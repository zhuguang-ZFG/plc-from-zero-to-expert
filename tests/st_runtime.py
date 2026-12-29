"""Execute the small ST subset used by the shipped process examples.

This is a deterministic test interpreter, NOT an IEC compiler/runtime. It uses
ideal elapsed milliseconds for TON, Python numbers, and one sequential task.
Unsupported declarations, tokens, calls and statements fail closed.
"""
from copy import deepcopy
from pathlib import Path
import re

TOKEN = re.compile(r'\s+|T#(?:\d+(?:MS|S|M|H))+|16#[0-9A-F]+|\d+\.\d+|\d+|'
                   r'[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*|:=|<>|<=|>=|[():;,=<>+\-]', re.I)


def tokens(source):
    source = re.sub(r'//[^\n]*', '', source)
    result, end = [], 0
    for match in TOKEN.finditer(source):
        if match.start() != end:
            raise ValueError(f'unsupported ST token near {source[end:end+30]!r}')
        if not match.group().isspace():
            result.append(match.group())
        end = match.end()
    if end != len(source):
        raise ValueError(f'unsupported ST suffix {source[end:]!r}')
    return result


class Parser:
    def __init__(self, source):
        self.items, self.index = tokens(source), 0

    def peek(self):
        return self.items[self.index].upper() if self.index < len(self.items) else ''

    def take(self, expected=None):
        if self.index >= len(self.items):
            raise ValueError(f'unexpected end of ST; expected {expected}')
        value = self.items[self.index]
        self.index += 1
        if expected and value.upper() != expected:
            raise ValueError(f'expected {expected}, got {value}')
        return value

    def expression(self, minimum=0):
        precedence = {'OR': 1, 'AND': 2, '=': 3, '<>': 3, '<': 3, '>': 3,
                      '<=': 3, '>=': 3, '+': 4, '-': 4}
        token = self.take()
        if token.upper() in ('NOT', '-'):
            left = ('unary', token.upper(), self.expression(5))
        elif token == '(':
            left = self.expression()
            self.take(')')
        else:
            left = ('value', token)
        while self.peek() in precedence and precedence[self.peek()] >= minimum:
            op = self.take().upper()
            right = self.expression(precedence[op] + 1)
            left = ('binary', op, left, right)
        return left

    def statements(self, endings=(), case=False):
        result = []
        while self.peek() and self.peek() not in endings:
            if case and self.index+1 < len(self.items) and self.items[self.index+1] == ':':
                break
            if self.peek() == 'IF':
                self.take('IF')
                branches = []
                while True:
                    condition = self.expression()
                    self.take('THEN')
                    branches.append((condition, self.statements(('ELSIF', 'ELSE', 'END_IF'))))
                    if self.peek() != 'ELSIF':
                        break
                    self.take('ELSIF')
                other = []
                if self.peek() == 'ELSE':
                    self.take('ELSE')
                    other = self.statements(('END_IF',))
                self.take('END_IF')
                self.take(';')
                result.append(('if', branches, other))
            elif self.peek() == 'CASE':
                self.take('CASE')
                selector = self.expression()
                self.take('OF')
                branches = []
                while self.peek() not in ('ELSE', 'END_CASE'):
                    label = self.take()
                    self.take(':')
                    branches.append((label, self.statements(('ELSE', 'END_CASE'), case=True)))
                other = []
                if self.peek() == 'ELSE':
                    self.take('ELSE')
                    other = self.statements(('END_CASE',))
                self.take('END_CASE')
                self.take(';')
                result.append(('case', selector, branches, other))
            else:
                name = self.take()
                if self.peek() == ':=':
                    self.take(':=')
                    result.append(('assign', name, self.expression()))
                else:
                    self.take('(')
                    arguments = []
                    while self.peek() != ')':
                        key = self.take()
                        self.take(':=')
                        arguments.append((key, self.expression()))
                        if self.peek() != ',':
                            break
                        self.take(',')
                    self.take(')')
                    result.append(('call', name, arguments))
                self.take(';')
        return result


def literal(value):
    upper = value.upper()
    if upper in ('TRUE', 'FALSE'):
        return upper == 'TRUE'
    if upper.startswith('T#'):
        return sum(int(n) * {'MS': 1, 'S': 1000, 'M': 60000, 'H': 3600000}[unit]
                   for n, unit in re.findall(r'(\d+)(MS|S|M|H)', upper[2:]))
    if upper.startswith('16#'):
        return int(value[3:], 16)
    if re.fullmatch(r'\d+(?:\.\d+)?', value):
        return float(value) if '.' in value else int(value)
    raise KeyError(value)


class Library:
    def __init__(self, paths):
        self.enums, self.structs, self.blocks = {}, {}, {}
        sources = [Path(path).read_text(encoding='utf-8') for path in paths]
        for source in sources:
            clean = re.sub(r'//[^\n]*', '', source)
            for name, fields in re.findall(r'TYPE\s+(\w+)\s*:\s*\((.*?)\);\s*END_TYPE', clean, re.S):
                current = 0
                for item in fields.split(','):
                    parts = item.strip().split(':=')
                    field = parts[0].strip()
                    if len(parts) == 2:
                        current = int(parts[1])
                    self.enums[field] = self.enums[name + '.' + field] = current
                    current += 1
                self.structs[name] = 0
            for name, fields in re.findall(r'TYPE\s+(\w+)\s*:\s*STRUCT(.*?)END_STRUCT\s*END_TYPE', clean, re.S):
                self.structs[name] = {key: literal(value.strip()) for key, value in
                    re.findall(r'(\w+)\s*:\s*\w+\s*:=\s*([^;]+);', fields)}
            match = re.search(r'\b(FUNCTION_BLOCK|PROGRAM)\s+(\w+)(.*?)END_(?:FUNCTION_BLOCK|PROGRAM)', clean, re.S)
            if match:
                self.blocks[match[2]] = (match[1], match[3])

    def instance(self, name):
        return Block(self, name)


class Timer:
    def __init__(self, edge=False):
        self.data = {'Q': False, 'ET': 0}
        self.edge, self.previous, self.since = edge, False, None
        self.calls = 0

    def call(self, now, arguments):
        self.calls += 1
        if self.edge:
            level = bool(arguments['CLK'])
            self.data['Q'] = level and not self.previous
            self.previous = level
        else:
            if not arguments['IN']:
                self.since = None
            elif self.since is None:
                self.since = now
            self.data['ET'] = 0 if self.since is None else min(arguments['PT'], now-self.since)
            self.data['Q'] = bool(arguments['IN'] and self.data['ET'] >= arguments['PT'])


class Block:
    def __init__(self, library, name):
        self.library, self.data, self.inputs = library, {}, set()
        self.calls, self.last_time = 0, None
        kind, source = library.blocks[name]
        self.program = kind == 'PROGRAM'
        sections = re.findall(r'\b(VAR_INPUT|VAR_OUTPUT|VAR)\b(.*?)END_VAR', source, re.S)
        for scope, body in sections:
            for declaration in body.split(';'):
                if not declaration.strip():
                    continue
                match = re.fullmatch(r'\s*([\w,\s]+):\s*(\w+)(?:\s*:=\s*(.+))?\s*', declaration, re.S)
                if not match:
                    raise ValueError(f'unsupported declaration {declaration!r}')
                names, type_name, initial = match.groups()
                for key in names.replace(' ', '').replace('\n', '').replace('\r', '').split(','):
                    if type_name in ('TON', 'R_TRIG'):
                        value = Timer(type_name == 'R_TRIG')
                    elif type_name in library.blocks:
                        value = library.instance(type_name)
                    else:
                        if type_name not in library.structs and type_name not in (
                                'BOOL', 'INT', 'WORD', 'UDINT', 'TIME', 'REAL'):
                            raise ValueError(f'unsupported type {type_name}')
                        value = deepcopy(library.structs.get(type_name, False if type_name == 'BOOL' else 0))
                    self.data[key] = self.evaluate(Parser(initial).expression()) if initial else value
                    if scope == 'VAR_INPUT':
                        self.inputs.add(key)
        body = re.sub(r'\b(?:VAR_INPUT|VAR_OUTPUT|VAR)\b.*?END_VAR', '', source, flags=re.S)
        parser = Parser(body)
        self.code = parser.statements()
        if parser.peek():
            raise ValueError('unparsed ST body')

    def get(self, name):
        try:
            return literal(name)
        except KeyError:
            pass
        if name in self.library.enums:
            return self.library.enums[name]
        path = name.split('.')
        value = self.data[path[0]]
        for part in path[1:]:
            value = value[part] if isinstance(value, dict) else value.data[part]
        return value

    def evaluate(self, node):
        kind = node[0]
        if kind == 'value':
            return self.get(node[1])
        if kind == 'unary':
            value = self.evaluate(node[2])
            return not value if node[1] == 'NOT' else -value
        a, b = self.evaluate(node[2]), self.evaluate(node[3])
        op = node[1]
        return {'OR': lambda: a | b, 'AND': lambda: a & b,
                '=': lambda: a == b, '<>': lambda: a != b,
                '<': lambda: a < b, '>': lambda: a > b,
                '<=': lambda: a <= b, '>=': lambda: a >= b,
                '+': lambda: a+b, '-': lambda: a-b}[op]()

    def execute(self, code, now):
        for node in code:
            kind = node[0]
            if kind == 'assign':
                if node[1] not in self.data:
                    raise ValueError(f'undeclared assignment {node[1]}')
                self.data[node[1]] = self.evaluate(node[2])
            elif kind == 'call':
                self.data[node[1]].call(now, {key: self.evaluate(value) for key, value in node[2]})
            elif kind == 'if':
                selected = next((body for condition, body in node[1] if self.evaluate(condition)), node[2])
                self.execute(selected, now)
            elif kind == 'case':
                value = self.evaluate(node[1])
                selected = next((body for label, body in node[2] if self.get(label) == value), node[3])
                self.execute(selected, now)

    def call(self, now, arguments=None, **inputs):
        arguments = dict(arguments or {}, **inputs)
        # PROGRAM simulation variables may be written by its test harness.
        if set(arguments) - self.data.keys():
            raise ValueError('unknown input')
        if not self.program and set(arguments) - self.inputs:
            raise ValueError('cannot write FB internals through input arguments')
        if self.last_time is not None and now <= self.last_time:
            raise ValueError('call time must strictly increase')
        self.data.update(deepcopy(arguments))
        self.calls += 1
        self.execute(self.code, now)
        self.last_time = now
        return self

use crate::parser::{self, Expr, ExprKind, Scope, Statement, StatementKind};
use crate::{Diagnostic, Location, Type, Value};
use std::collections::{BTreeMap, BTreeSet};

#[derive(Debug, Clone)]
pub struct Variable {
    pub name: String,
    pub ty: Type,
    pub scope: &'static str,
    pub initial: Value,
}
#[derive(Debug, Clone)]
pub(crate) enum ExprOp {
    Constant(Value),
    Load(usize),
    Unary(String, Location),
    Binary(String, Location),
}
pub(crate) type Expression = Vec<ExprOp>;
#[derive(Debug, Clone)]
pub(crate) enum Op {
    Store(usize, Expression),
    Branch(Expression, usize),
    Jump(usize),
    Call(usize, Vec<(usize, Expression)>),
}
#[derive(Debug, Clone)]
pub(crate) struct Instruction {
    pub op: Op,
    pub at: Location,
}
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum BlockKind {
    Ton,
    Tof,
    Tp,
    Edge,
    Ctu,
}
#[derive(Debug, Clone)]
pub(crate) struct Block {
    pub name: String,
    pub kind: BlockKind,
    pub pins: BTreeMap<String, usize>,
}
#[derive(Debug, Clone)]
pub struct Program {
    pub name: String,
    pub(crate) variables: Vec<Variable>,
    pub(crate) names: BTreeMap<String, usize>,
    pub(crate) code: Vec<Instruction>,
    pub(crate) blocks: Vec<Block>,
}
impl Program {
    pub fn variables(&self) -> &[Variable] {
        &self.variables
    }
    pub fn instruction_count(&self) -> usize {
        self.code.len()
    }
    pub(crate) fn slot(&self, name: &str, at: Location) -> Result<usize, Diagnostic> {
        self.names
            .get(&name.to_ascii_uppercase())
            .copied()
            .ok_or_else(|| Diagnostic::new("E_NAME", at, format!("未声明的变量 {name}")))
    }
}

pub fn compile(source: &str) -> Result<Program, Diagnostic> {
    let unit = parser::parse(source)?;
    let mut c = Compiler {
        program: Program {
            name: unit.name,
            variables: Vec::new(),
            names: BTreeMap::new(),
            code: Vec::new(),
            blocks: Vec::new(),
        },
        scopes: Vec::new(),
        reserved: BTreeSet::new(),
    };
    for declaration in unit.declarations {
        let at = declaration.type_name.at;
        let ty = match declaration.type_name.text.to_ascii_uppercase().as_str() {
            "BOOL" => Some(Type::Bool),
            "INT" => Some(Type::Int),
            "TIME" => Some(Type::Time),
            _ => None,
        };
        for name in declaration.names {
            if !c.reserved.insert(name.text.to_ascii_uppercase()) {
                return Err(Diagnostic::new(
                    "E_DUPLICATE",
                    name.at,
                    format!("重复声明 {}", name.text),
                ));
            }
            if let Some(ty) = ty {
                let value = if let Some(ref expression) = declaration.initial {
                    let (actual, ops) = c.expression(expression)?;
                    if actual != ty {
                        return Err(Diagnostic::new(
                            "E_TYPE",
                            expression.at,
                            "初值与声明类型不一致",
                        ));
                    }
                    if ops.iter().any(|op| matches!(op, ExprOp::Load(_))) {
                        return Err(Diagnostic::new(
                            "E_INITIAL",
                            expression.at,
                            "初值目前只支持常量表达式",
                        ));
                    }
                    evaluate(&ops, &[])?
                } else {
                    match ty {
                        Type::Bool => Value::Bool(false),
                        Type::Int => Value::Int(0),
                        Type::Time => Value::Time(0),
                    }
                };
                c.add_variable(name.text, ty, declaration.scope, value, at)?;
            } else {
                if declaration.scope != Scope::Local || declaration.initial.is_some() {
                    return Err(Diagnostic::new(
                        "E_DECL",
                        at,
                        "内置功能块必须在 VAR 中声明，且不能指定初值",
                    ));
                }
                let (kind, fields): (_, &[(&str, Type)]) =
                    match declaration.type_name.text.to_ascii_uppercase().as_str() {
                        "TON" => (
                            BlockKind::Ton,
                            &[
                                ("IN", Type::Bool),
                                ("PT", Type::Time),
                                ("Q", Type::Bool),
                                ("ET", Type::Time),
                            ],
                        ),
                        "TOF" => (
                            BlockKind::Tof,
                            &[
                                ("IN", Type::Bool),
                                ("PT", Type::Time),
                                ("Q", Type::Bool),
                                ("ET", Type::Time),
                            ],
                        ),
                        "TP" => (
                            BlockKind::Tp,
                            &[
                                ("IN", Type::Bool),
                                ("PT", Type::Time),
                                ("Q", Type::Bool),
                                ("ET", Type::Time),
                            ],
                        ),
                        "R_TRIG" => (
                            BlockKind::Edge,
                            &[("CLK", Type::Bool), ("Q", Type::Bool), ("M", Type::Bool)],
                        ),
                        "CTU" => (
                            BlockKind::Ctu,
                            &[
                                ("CU", Type::Bool),
                                ("RESET", Type::Bool),
                                ("PV", Type::Int),
                                ("Q", Type::Bool),
                                ("CV", Type::Int),
                                ("M", Type::Bool),
                            ],
                        ),
                        _ => return Err(Diagnostic::new("E_TYPE", at, "不支持的功能块")),
                    };
                let mut pins = BTreeMap::new();
                for &(field, ty) in fields {
                    let default = match ty {
                        Type::Bool => Value::Bool(false),
                        Type::Int => Value::Int(0),
                        Type::Time => Value::Time(0),
                    };
                    let slot = c.add_variable(
                        format!("{}.{}", name.text, field),
                        ty,
                        Scope::Pin,
                        default,
                        at,
                    )?;
                    pins.insert(field.to_owned(), slot);
                }
                c.program.blocks.push(Block {
                    name: name.text,
                    kind,
                    pins,
                });
            }
        }
    }
    c.statements(&unit.body)?;
    Ok(c.program)
}
struct Compiler {
    program: Program,
    scopes: Vec<Scope>,
    reserved: BTreeSet<String>,
}
impl Compiler {
    fn add_variable(
        &mut self,
        name: String,
        ty: Type,
        scope: Scope,
        initial: Value,
        at: Location,
    ) -> Result<usize, Diagnostic> {
        if self.program.variables.len() >= 2048 {
            return Err(Diagnostic::new("E_LIMIT", at, "变量数超过 2048"));
        }
        let index = self.program.variables.len();
        self.program.names.insert(name.to_ascii_uppercase(), index);
        self.program.variables.push(Variable {
            name,
            ty,
            scope: match scope {
                Scope::Input => "input",
                Scope::Output => "output",
                Scope::Local => "local",
                Scope::Pin => "pin",
            },
            initial,
        });
        self.scopes.push(scope);
        Ok(index)
    }
    fn expression(&self, expr: &Expr) -> Result<(Type, Expression), Diagnostic> {
        let error = |message: &str| Diagnostic::new("E_TYPE", expr.at, message);
        match &expr.kind {
            ExprKind::Atom(name) => {
                let upper = name.to_ascii_uppercase();
                let value = if upper == "TRUE" {
                    Some(Value::Bool(true))
                } else if upper == "FALSE" {
                    Some(Value::Bool(false))
                } else if upper.starts_with("T#") || upper.starts_with("TIME#") {
                    Some(Value::Time(
                        time_literal(&upper)
                            .map_err(|s| Diagnostic::new("E_LITERAL", expr.at, s))?,
                    ))
                } else if name.starts_with(|c: char| c.is_ascii_digit()) {
                    Some(Value::Int(name.parse().map_err(|_| {
                        Diagnostic::new("E_LITERAL", expr.at, "INT 字面量必须在 -32768..32767 之间")
                    })?))
                } else {
                    None
                };
                if let Some(value) = value {
                    Ok((value.ty(), vec![ExprOp::Constant(value)]))
                } else {
                    let index = self.program.slot(name, expr.at)?;
                    Ok((self.program.variables[index].ty, vec![ExprOp::Load(index)]))
                }
            }
            ExprKind::Unary(op, child) => {
                if op == "-" && matches!(&child.kind, ExprKind::Atom(s) if s == "32768") {
                    return Ok((Type::Int, vec![ExprOp::Constant(Value::Int(i16::MIN))]));
                }
                let (ty, mut code) = self.expression(child)?;
                if (op == "NOT" && ty != Type::Bool) || (op != "NOT" && ty != Type::Int) {
                    return Err(error("NOT 需要 BOOL，正负号需要 INT"));
                }
                code.push(ExprOp::Unary(op.clone(), expr.at));
                Ok((ty, code))
            }
            ExprKind::Binary(op, a, b) => {
                let (ta, mut code) = self.expression(a)?;
                let (tb, other) = self.expression(b)?;
                if ta != tb {
                    return Err(error("两侧操作数类型不同；不进行隐式类型转换"));
                }
                let ty = match op.as_str() {
                    "AND" | "OR" | "XOR" if ta == Type::Bool => Type::Bool,
                    "+" | "-" | "*" | "/" if ta == Type::Int => Type::Int,
                    "=" | "<>" => Type::Bool,
                    "<" | ">" | "<=" | ">=" if ta != Type::Bool => Type::Bool,
                    _ => return Err(error("该操作符不适用于当前类型")),
                };
                code.extend(other);
                code.push(ExprOp::Binary(op.clone(), expr.at));
                Ok((ty, code))
            }
        }
    }
    fn emit(&mut self, at: Location, op: Op) -> usize {
        let i = self.program.code.len();
        self.program.code.push(Instruction { op, at });
        i
    }
    fn statements(&mut self, statements: &[Statement]) -> Result<(), Diagnostic> {
        for statement in statements {
            let at = statement.at;
            match &statement.kind {
                StatementKind::Assign(name, expr) => {
                    let index = self.program.slot(name, at)?;
                    if matches!(self.scopes[index], Scope::Input | Scope::Pin) {
                        return Err(Diagnostic::new(
                            "E_WRITE",
                            at,
                            "不能写入输入变量或功能块引脚；请通过调用传参",
                        ));
                    }
                    let (ty, code) = self.expression(expr)?;
                    if ty != self.program.variables[index].ty {
                        return Err(Diagnostic::new("E_TYPE", at, "赋值类型不一致"));
                    }
                    self.emit(at, Op::Store(index, code));
                }
                StatementKind::Call(name, args) => {
                    let index = self
                        .program
                        .blocks
                        .iter()
                        .position(|b| b.name.eq_ignore_ascii_case(name))
                        .ok_or_else(|| {
                            Diagnostic::new("E_CALL", at, format!("未声明的功能块实例 {name}"))
                        })?;
                    let block = &self.program.blocks[index];
                    let required: &[&str] = match block.kind {
                        BlockKind::Ton | BlockKind::Tof | BlockKind::Tp => &["IN", "PT"],
                        BlockKind::Edge => &["CLK"],
                        BlockKind::Ctu => &["CU", "RESET", "PV"],
                    };
                    let mut seen = BTreeSet::new();
                    let mut code = Vec::new();
                    for (pin, expr) in args {
                        let key = pin.text.to_ascii_uppercase();
                        if !required.contains(&key.as_str()) || !seen.insert(key.clone()) {
                            return Err(Diagnostic::new(
                                "E_PIN",
                                pin.at,
                                "未知、只读或重复的功能块参数",
                            ));
                        }
                        let slot = block.pins[&key];
                        let (ty, ops) = self.expression(expr)?;
                        if self.program.variables[slot].ty != ty {
                            return Err(Diagnostic::new(
                                "E_TYPE",
                                expr.at,
                                format!("引脚 {key} 类型不匹配"),
                            ));
                        }
                        code.push((slot, ops));
                    }
                    if seen.len() != required.len() {
                        return Err(Diagnostic::new(
                            "E_PIN",
                            at,
                            format!("必须提供参数 {}", required.join(", ")),
                        ));
                    }
                    self.emit(at, Op::Call(index, code));
                }
                StatementKind::If(branches, other) => {
                    let mut exits = Vec::new();
                    for (condition, body) in branches {
                        let (ty, expression) = self.expression(condition)?;
                        if ty != Type::Bool {
                            return Err(Diagnostic::new(
                                "E_TYPE",
                                condition.at,
                                "IF 条件必须为 BOOL",
                            ));
                        }
                        let branch = self.emit(condition.at, Op::Branch(expression, 0));
                        self.statements(body)?;
                        exits.push(self.emit(at, Op::Jump(0)));
                        let next = self.program.code.len();
                        if let Op::Branch(_, target) = &mut self.program.code[branch].op {
                            *target = next;
                        }
                    }
                    self.statements(other)?;
                    let end = self.program.code.len();
                    for exit in exits {
                        self.program.code[exit].op = Op::Jump(end);
                    }
                }
            }
            if self.program.code.len() > 10_000 {
                return Err(Diagnostic::new("E_LIMIT", at, "指令数超过 10000"));
            }
        }
        Ok(())
    }
}

pub(crate) fn evaluate(code: &[ExprOp], memory: &[Value]) -> Result<Value, Diagnostic> {
    let mut stack = Vec::new();
    for op in code {
        match op {
            ExprOp::Constant(v) => stack.push(*v),
            ExprOp::Load(i) => stack.push(memory[*i]),
            ExprOp::Unary(op, at) => {
                let value = stack.pop().expect("compiler validated expression");
                stack.push(match (op.as_str(), value) {
                    ("NOT", Value::Bool(v)) => Value::Bool(!v),
                    ("+", v) => v,
                    ("-", Value::Int(v)) => Value::Int(
                        v.checked_neg()
                            .ok_or_else(|| Diagnostic::new("R_OVERFLOW", *at, "INT 取负溢出"))?,
                    ),
                    _ => unreachable!(),
                });
            }
            ExprOp::Binary(op, at) => {
                let b = stack.pop().expect("compiler validated expression");
                let a = stack.pop().expect("compiler validated expression");
                let fault = || {
                    Diagnostic::new(
                        if op == "/" && b == Value::Int(0) {
                            "R_ZERO"
                        } else {
                            "R_OVERFLOW"
                        },
                        *at,
                        "整数溢出或除零，仿真已停止",
                    )
                };
                let value = match (a, b) {
                    (Value::Bool(a), Value::Bool(b)) => Value::Bool(match op.as_str() {
                        "AND" => a && b,
                        "OR" => a || b,
                        "XOR" => a ^ b,
                        "=" => a == b,
                        "<>" => a != b,
                        _ => unreachable!(),
                    }),
                    (Value::Int(a), Value::Int(b))
                        if ["+", "-", "*", "/"].contains(&op.as_str()) =>
                    {
                        Value::Int(
                            match op.as_str() {
                                "+" => a.checked_add(b),
                                "-" => a.checked_sub(b),
                                "*" => a.checked_mul(b),
                                _ => a.checked_div(b),
                            }
                            .ok_or_else(fault)?,
                        )
                    }
                    _ => {
                        let (a, b) = match (a, b) {
                            (Value::Int(a), Value::Int(b)) => (i64::from(a), i64::from(b)),
                            (Value::Time(a), Value::Time(b)) => (i64::from(a), i64::from(b)),
                            _ => unreachable!(),
                        };
                        Value::Bool(match op.as_str() {
                            "=" => a == b,
                            "<>" => a != b,
                            "<" => a < b,
                            ">" => a > b,
                            "<=" => a <= b,
                            ">=" => a >= b,
                            _ => unreachable!(),
                        })
                    }
                };
                stack.push(value);
            }
        }
    }
    Ok(stack.pop().expect("compiler validated expression"))
}
fn time_literal(text: &str) -> Result<u32, &'static str> {
    let mut rest = text.split_once('#').ok_or("TIME 格式错误")?.1;
    let mut total = 0u32;
    let mut last = u32::MAX;
    while !rest.is_empty() {
        let count = rest.bytes().take_while(u8::is_ascii_digit).count();
        if count == 0 {
            return Err("TIME 需要整数和单位，如 T#20MS");
        }
        let n: u32 = rest[..count].parse().map_err(|_| "TIME 超出范围")?;
        rest = &rest[count..];
        let (unit, factor) = if rest.starts_with("MS") {
            (2, 1)
        } else if rest.starts_with('S') {
            (1, 1000)
        } else if rest.starts_with('M') {
            (1, 60_000)
        } else if rest.starts_with('H') {
            (1, 3_600_000)
        } else if rest.starts_with('D') {
            (1, 86_400_000)
        } else {
            return Err("TIME 单位需要 D/H/M/S/MS");
        };
        if factor >= last {
            return Err("TIME 单位必须按 D/H/M/S/MS 递减且不重复");
        }
        last = factor;
        total = total
            .checked_add(n.checked_mul(factor).ok_or("TIME 超出范围")?)
            .ok_or("TIME 超出范围")?;
        rest = &rest[unit..];
    }
    if last == u32::MAX {
        return Err("TIME 不可为空");
    }
    Ok(total)
}

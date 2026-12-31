use crate::lexer::{lex, Token};
use crate::{Diagnostic, Location};
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Scope {
    Input,
    Output,
    Local,
    Pin,
}
#[derive(Debug)]
pub(crate) struct Declaration {
    pub names: Vec<Token>,
    pub type_name: Token,
    pub bounds: Option<(i16, i16)>,
    pub initial: Option<Expr>,
    pub scope: Scope,
}
#[derive(Debug)]
pub(crate) struct Unit {
    pub name: Token,
    pub main: bool,
    pub declarations: Vec<Declaration>,
    pub body: Vec<Statement>,
}
#[derive(Debug)]
pub(crate) struct Expr {
    pub kind: ExprKind,
    pub at: Location,
}
#[derive(Debug)]
pub(crate) enum ExprKind {
    Atom(String),
    Index(String, Box<Expr>),
    Unary(String, Box<Expr>),
    Binary(String, Box<Expr>, Box<Expr>),
}
#[derive(Debug)]
pub(crate) struct Statement {
    pub kind: StatementKind,
    pub at: Location,
}
#[derive(Debug)]
pub(crate) enum StatementKind {
    Assign(String, Option<Expr>, Expr),
    Call(String, Vec<(Token, Expr)>),
    If(Vec<(Expr, Vec<Statement>)>, Vec<Statement>),
}
pub(crate) struct Record {
    pub name: Token,
    pub fields: Vec<Declaration>,
}
pub(crate) struct Source {
    pub units: Vec<Unit>,
    pub records: Vec<Record>,
}
fn parse_declarations(
    p: &mut Parser,
    scope: Scope,
    end: &str,
) -> Result<Vec<Declaration>, Diagnostic> {
    let mut declarations = Vec::new();
    while !p.is(end) {
        let mut names = vec![p.identifier()?];
        while p.eat(",") {
            names.push(p.identifier()?);
        }
        p.expect(":")?;
        let bounds = if p.eat("ARRAY") {
            p.expect("[")?;
            let low = p.bound()?;
            p.expect("..")?;
            let at = p.token().at;
            let high = p.bound()?;
            if low > high {
                return Err(Diagnostic::new("E_BOUNDS", at, "数组上界不能小于下界"));
            }
            p.expect("]")?;
            p.expect("OF")?;
            Some((low, high))
        } else {
            None
        };
        let type_name = if matches!(p.upper().as_str(), "BOOL" | "INT" | "TIME") {
            p.take()
        } else {
            p.identifier()?
        };
        let initial = if p.eat(":=") { Some(p.expr()?) } else { None };
        p.expect(";")?;
        declarations.push(Declaration {
            names,
            type_name,
            bounds,
            initial,
            scope,
        });
    }
    Ok(declarations)
}
pub(crate) fn parse(source: &str) -> Result<Source, Diagnostic> {
    let mut p = Parser {
        tokens: lex(source)?,
        index: 0,
        depth: 0,
        expression_nodes: 0,
    };
    let mut units = Vec::new();
    let mut records = Vec::new();
    while !p.is("") {
        if p.eat("TYPE") {
            loop {
                let name = p.identifier()?;
                p.expect(":")?;
                p.expect("STRUCT")?;
                let fields = parse_declarations(&mut p, Scope::Local, "END_STRUCT")?;
                if fields.is_empty() {
                    return Err(p.error("结构体至少需要一个字段"));
                }
                p.expect("END_STRUCT")?;
                p.eat(";");
                records.push(Record { name, fields });
                if p.eat("END_TYPE") {
                    p.eat(";");
                    break;
                }
            }
        } else {
            units.push(parse_unit(&mut p)?);
        }
    }
    if units.is_empty() {
        return Err(p.error("需要 PROGRAM 或 FUNCTION_BLOCK 入口"));
    }
    Ok(Source { units, records })
}
fn parse_unit(p: &mut Parser) -> Result<Unit, Diagnostic> {
    let opening = p.take();
    let end = match opening.text.to_ascii_uppercase().as_str() {
        "FUNCTION_BLOCK" => "END_FUNCTION_BLOCK",
        "PROGRAM" => "END_PROGRAM",
        _ => {
            return Err(Diagnostic::new(
                "E_PARSE",
                opening.at,
                "需要 FUNCTION_BLOCK 或 PROGRAM",
            ))
        }
    };
    let name = p.identifier()?;
    let mut declarations = Vec::new();
    while matches!(p.upper().as_str(), "VAR" | "VAR_INPUT" | "VAR_OUTPUT") {
        let scope = match p.take().text.to_ascii_uppercase().as_str() {
            "VAR_INPUT" => Scope::Input,
            "VAR_OUTPUT" => Scope::Output,
            _ => Scope::Local,
        };
        declarations.extend(parse_declarations(p, scope, "END_VAR")?);
        p.expect("END_VAR")?;
    }
    let body = p.statements(&[end])?;
    p.expect(end)?;
    Ok(Unit {
        main: end == "END_PROGRAM",
        name,
        declarations,
        body,
    })
}
struct Parser {
    tokens: Vec<Token>,
    index: usize,
    depth: usize,
    expression_nodes: usize,
}
impl Parser {
    fn token(&self) -> &Token {
        &self.tokens[self.index]
    }
    fn upper(&self) -> String {
        self.token().text.to_ascii_uppercase()
    }
    fn is(&self, s: &str) -> bool {
        self.token().text.eq_ignore_ascii_case(s)
    }
    fn error(&self, s: impl Into<String>) -> Diagnostic {
        Diagnostic::new("E_PARSE", self.token().at, s)
    }
    fn take(&mut self) -> Token {
        let t = self.token().clone();
        if self.index + 1 < self.tokens.len() {
            self.index += 1;
        }
        t
    }
    fn eat(&mut self, s: &str) -> bool {
        if self.is(s) {
            self.take();
            true
        } else {
            false
        }
    }
    fn expect(&mut self, s: &str) -> Result<Token, Diagnostic> {
        if self.is(s) {
            Ok(self.take())
        } else {
            Err(self.error(format!("需要 {s}，实际为 {:?}", self.token().text)))
        }
    }
    fn identifier(&mut self) -> Result<Token, Diagnostic> {
        let s = self.upper();
        let reserved = [
            "FUNCTION_BLOCK",
            "END_FUNCTION_BLOCK",
            "PROGRAM",
            "END_PROGRAM",
            "VAR",
            "VAR_INPUT",
            "VAR_OUTPUT",
            "END_VAR",
            "IF",
            "THEN",
            "ELSE",
            "ELSIF",
            "END_IF",
            "TRUE",
            "FALSE",
            "AND",
            "OR",
            "XOR",
            "NOT",
            "CASE",
            "OF",
            "ARRAY",
            "TYPE",
            "END_TYPE",
            "STRUCT",
            "END_STRUCT",
            "END_CASE",
            "FOR",
            "WHILE",
            "REPEAT",
            "RETURN",
            "BOOL",
            "INT",
            "TIME",
            "RETAIN",
            "CONSTANT",
            "AT",
            "END_FOR",
            "DO",
        ];
        if s.as_bytes()
            .first()
            .is_some_and(|c| c.is_ascii_alphabetic() || *c == b'_')
            && s.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'_')
            && !reserved.contains(&s.as_str())
        {
            Ok(self.take())
        } else {
            Err(self.error("需要标识符；该语法可能尚未支持"))
        }
    }
    fn bound(&mut self) -> Result<i16, Diagnostic> {
        let at = self.token().at;
        let sign = if self.eat("-") {
            "-"
        } else {
            self.eat("+");
            ""
        };
        let digits = self.take();
        if digits.text.bytes().all(|c| c.is_ascii_digit()) {
            if let Ok(n) = format!("{sign}{}", digits.text).parse() {
                return Ok(n);
            }
        }
        Err(Diagnostic::new(
            "E_BOUNDS",
            at,
            "数组边界需要 -32768..32767 的整数常量",
        ))
    }
    // Keep the index position in the path so a[i].b and a.b[i] stay distinct.
    fn path(&mut self) -> Result<(String, Option<Expr>), Diagnostic> {
        let mut name = self.identifier()?.text;
        let mut index = None;
        loop {
            if self.eat(".") {
                name.push('.');
                name.push_str(&self.identifier()?.text);
            } else if self.eat("[") {
                if index.is_some() {
                    return Err(self.error("同一路径只支持一维数组"));
                }
                index = Some(self.expression(0)?);
                self.expect("]")?;
                name.push_str("[]");
            } else {
                break;
            }
        }
        Ok((name, index))
    }
    fn enter(&mut self) -> Result<(), Diagnostic> {
        self.depth += 1;
        if self.depth > 48 {
            return Err(self.error("嵌套超过 48 层"));
        }
        Ok(())
    }
    fn expr(&mut self) -> Result<Expr, Diagnostic> {
        self.expression_nodes = 0;
        self.expression(0)
    }
    fn expression(&mut self, minimum: u8) -> Result<Expr, Diagnostic> {
        self.enter()?;
        self.expression_nodes += 1;
        if self.expression_nodes > 128 {
            return Err(self.error("单个表达式过长，请拆分为中间变量"));
        }
        let token = self.token().clone();
        let op = self.upper();
        let mut left = if ["NOT", "-", "+"].contains(&op.as_str()) {
            self.take();
            Expr {
                kind: ExprKind::Unary(op, Box::new(self.expression(8)?)),
                at: token.at,
            }
        } else if self.eat("(") {
            let e = self.expression(0)?;
            self.expect(")")?;
            e
        } else if op == "TRUE"
            || op == "FALSE"
            || token.text.starts_with(|c: char| c.is_ascii_digit())
            || op.starts_with("T#")
            || op.starts_with("TIME#")
        {
            self.take();
            Expr {
                kind: ExprKind::Atom(token.text),
                at: token.at,
            }
        } else {
            let (name, index) = self.path()?;
            let kind = if let Some(index) = index {
                ExprKind::Index(name, Box::new(index))
            } else {
                ExprKind::Atom(name)
            };
            Expr { kind, at: token.at }
        };
        loop {
            let op = self.upper();
            let precedence = match op.as_str() {
                "OR" => 1,
                "XOR" => 2,
                "AND" => 3,
                "=" | "<>" => 4,
                "<" | ">" | "<=" | ">=" => 5,
                "+" | "-" => 6,
                "*" | "/" => 7,
                _ => break,
            };
            if precedence < minimum {
                break;
            }
            let at = self.take().at;
            let right = self.expression(precedence + 1)?;
            left = Expr {
                kind: ExprKind::Binary(op, Box::new(left), Box::new(right)),
                at,
            };
        }
        self.depth -= 1;
        Ok(left)
    }
    fn statements(&mut self, endings: &[&str]) -> Result<Vec<Statement>, Diagnostic> {
        self.enter()?;
        let mut result = Vec::new();
        while !endings.iter().any(|s| self.is(s)) {
            if self.is("") {
                return Err(self.error("文件意外结束"));
            }
            let at = self.token().at;
            let kind = if self.eat("IF") {
                let mut branches = Vec::new();
                loop {
                    let condition = self.expr()?;
                    self.expect("THEN")?;
                    let body = self.statements(&["ELSIF", "ELSE", "END_IF"])?;
                    branches.push((condition, body));
                    if !self.eat("ELSIF") {
                        break;
                    }
                }
                let other = if self.eat("ELSE") {
                    self.statements(&["END_IF"])?
                } else {
                    Vec::new()
                };
                self.expect("END_IF")?;
                StatementKind::If(branches, other)
            } else {
                self.expression_nodes = 0;
                let (name, index) = self.path()?;
                if index.is_some() || self.is(":=") {
                    self.expect(":=")?;
                    StatementKind::Assign(name, index, self.expr()?)
                } else {
                    self.expect("(")?;
                    let mut args = Vec::new();
                    if !self.is(")") {
                        loop {
                            let pin = self.identifier()?;
                            self.expect(":=")?;
                            args.push((pin, self.expr()?));
                            if !self.eat(",") {
                                break;
                            }
                        }
                    }
                    self.expect(")")?;
                    StatementKind::Call(name, args)
                }
            };
            self.expect(";")?;
            result.push(Statement { kind, at });
        }
        self.depth -= 1;
        Ok(result)
    }
}

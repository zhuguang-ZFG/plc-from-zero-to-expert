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
    pub initial: Option<Expr>,
    pub scope: Scope,
}
#[derive(Debug)]
pub(crate) struct Unit {
    pub name: String,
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
    Assign(String, Expr),
    Call(String, Vec<(Token, Expr)>),
    If(Vec<(Expr, Vec<Statement>)>, Vec<Statement>),
}
pub(crate) fn parse(source: &str) -> Result<Unit, Diagnostic> {
    let mut p = Parser {
        tokens: lex(source)?,
        index: 0,
        depth: 0,
        expression_nodes: 0,
    };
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
    let name = p.identifier()?.text;
    let mut declarations = Vec::new();
    while matches!(p.upper().as_str(), "VAR" | "VAR_INPUT" | "VAR_OUTPUT") {
        let scope = match p.take().text.to_ascii_uppercase().as_str() {
            "VAR_INPUT" => Scope::Input,
            "VAR_OUTPUT" => Scope::Output,
            _ => Scope::Local,
        };
        while !p.is("END_VAR") {
            let mut names = vec![p.identifier()?];
            while p.eat(",") {
                names.push(p.identifier()?);
            }
            p.expect(":")?;
            let type_name = p.take();
            if !["BOOL", "INT", "TIME", "TON", "TOF", "TP", "R_TRIG", "CTU"]
                .iter()
                .any(|s| type_name.text.eq_ignore_ascii_case(s))
            {
                return Err(Diagnostic::new(
                    "E_TYPE",
                    type_name.at,
                    format!("不支持的类型 {}", type_name.text),
                ));
            }
            let initial = if p.eat(":=") { Some(p.expr()?) } else { None };
            p.expect(";")?;
            declarations.push(Declaration {
                names,
                type_name,
                initial,
                scope,
            });
        }
        p.expect("END_VAR")?;
    }
    let body = p.statements(&[end])?;
    p.expect(end)?;
    if !p.is("") {
        return Err(p.error("只支持单个程序单元；末尾存在未解析内容"));
    }
    Ok(Unit {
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
    fn path(&mut self) -> Result<String, Diagnostic> {
        let mut s = self.identifier()?.text;
        if self.eat(".") {
            s.push('.');
            s.push_str(&self.identifier()?.text);
        }
        Ok(s)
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
            Expr {
                kind: ExprKind::Atom(self.path()?),
                at: token.at,
            }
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
                let name = self.path()?;
                if self.eat(":=") {
                    StatementKind::Assign(name, self.expr()?)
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

//! Bounded ST compiler and deterministic teaching simulator. No hardware I/O.
#![deny(unsafe_code)]
mod arm_cell;
mod compiler;
mod lexer;
mod motion;
mod parser;
mod plant;
mod runtime;
mod scheduler;
mod sensor;
pub mod session;
#[cfg(target_arch = "wasm32")]
// Only the five uniquely named ABI export attributes need this exception.
// The bridge contains no unsafe blocks or raw-pointer dereferences.
#[allow(unsafe_code)]
mod wasm;
mod workbench;
pub use compiler::{compile, Program, Variable};
pub use plant::{MotorConfig, Plant, PlantKind};
pub use runtime::{Phase, ScanTiming, Simulator, Snapshot};
pub use sensor::SensorConfig;
use std::fmt;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub struct Location {
    pub line: usize,
    pub column: usize,
}
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Diagnostic {
    pub code: &'static str,
    pub location: Location,
    pub message: String,
}
impl Diagnostic {
    pub(crate) fn new(code: &'static str, location: Location, message: impl Into<String>) -> Self {
        Self {
            code,
            location,
            message: message.into(),
        }
    }
    pub fn json(&self) -> String {
        format!(
            r#"{{"code":{},"line":{},"column":{},"message":{}}}"#,
            quote(self.code),
            self.location.line,
            self.location.column,
            quote(&self.message)
        )
    }
}
impl fmt::Display for Diagnostic {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(
            f,
            "{}:{}: {}: {}",
            self.location.line, self.location.column, self.code, self.message
        )
    }
}
impl std::error::Error for Diagnostic {}
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Type {
    Bool,
    Int,
    Time,
}
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Value {
    Bool(bool),
    Int(i16),
    Time(u32),
}
impl Value {
    pub fn ty(self) -> Type {
        match self {
            Self::Bool(_) => Type::Bool,
            Self::Int(_) => Type::Int,
            Self::Time(_) => Type::Time,
        }
    }
    pub(crate) fn boolean(self) -> bool {
        matches!(self, Self::Bool(true))
    }
    pub fn parse(ty: Type, text: &str) -> Result<Self, String> {
        match ty {
            Type::Bool => match text.to_ascii_uppercase().as_str() {
                "1" | "TRUE" => Ok(Self::Bool(true)),
                "0" | "FALSE" => Ok(Self::Bool(false)),
                _ => Err("BOOL 需要 TRUE/FALSE 或 1/0".into()),
            },
            Type::Int => text
                .parse::<i16>()
                .map(Self::Int)
                .map_err(|_| "INT 超出 -32768..32767 或格式错误".into()),
            Type::Time => text
                .parse::<u32>()
                .map(Self::Time)
                .map_err(|_| "TIME 需要非负毫秒整数".into()),
        }
    }
    pub fn json(self) -> String {
        match self {
            Self::Bool(v) => v.to_string(),
            Self::Int(v) => v.to_string(),
            Self::Time(v) => v.to_string(),
        }
    }
}
impl fmt::Display for Value {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Bool(v) => write!(f, "{}", u8::from(*v)),
            Self::Int(v) => write!(f, "{v}"),
            Self::Time(v) => write!(f, "{v}"),
        }
    }
}
pub fn quote(text: &str) -> String {
    let mut result = String::from("\"");
    for c in text.chars() {
        match c {
            '"' => result.push_str("\\\""),
            '\\' => result.push_str("\\\\"),
            '\n' => result.push_str("\\n"),
            '\r' => result.push_str("\\r"),
            '\t' => result.push_str("\\t"),
            c if c.is_control() => result.push_str(&format!("\\u{:04x}", c as u32)),
            c => result.push(c),
        }
    }
    result.push('"');
    result
}

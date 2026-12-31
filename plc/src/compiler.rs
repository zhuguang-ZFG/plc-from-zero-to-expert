use crate::parser::{
    self, Declaration, Expr, ExprKind, Record, Scope, Statement, StatementKind, Unit,
};
use crate::{Diagnostic, Location, Type, Value};
use std::collections::{BTreeMap, BTreeSet};
use std::sync::Arc;

#[derive(Debug, Clone)]
pub struct Variable {
    pub name: String,
    pub ty: Type,
    pub scope: &'static str,
    pub initial: Value,
}
#[derive(Debug, Clone)]
struct Array {
    name: String,
    base: usize,
    low: i16,
    high: i16,
}
#[derive(Debug, Clone)]
pub(crate) struct Access {
    array: Arc<Array>,
    at: Location,
}
impl Access {
    pub(crate) fn slot(&self, index: Value, code: &'static str) -> Result<usize, Diagnostic> {
        let Value::Int(i) = index else { unreachable!() };
        let a = &self.array;
        if !(a.low..=a.high).contains(&i) {
            return Err(Diagnostic::new(
                code,
                self.at,
                format!(
                    "数组 {} 下标 {} 越界，允许范围 {}..{}",
                    a.name, i, a.low, a.high
                ),
            ));
        }
        Ok(a.base + (i32::from(i) - i32::from(a.low)) as usize)
    }
}
#[derive(Debug, Clone)]
pub(crate) enum Target {
    Direct(usize),
    Indexed(Access, Expression),
}
#[derive(Debug, Clone)]
pub(crate) enum ExprOp {
    Constant(Value),
    Load(usize),
    Index(Access),
    Unary(String, Location),
    Binary(String, Location),
}
pub(crate) type Expression = Vec<ExprOp>;
#[derive(Debug, Clone)]
pub(crate) enum Op {
    Store(Target, Expression),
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
    Custom,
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
    let parser::Source { units, records } = parser::parse(source)?;
    let mut types = BTreeMap::new();
    for record in &records {
        let key = record.name.text.to_ascii_uppercase();
        if matches!(key.as_str(), "TON" | "TOF" | "TP" | "CTU" | "R_TRIG")
            || types.insert(key, record).is_some()
        {
            return Err(Diagnostic::new(
                "E_DUPLICATE",
                record.name.at,
                "结构体名称重复或与内置类型同名",
            ));
        }
    }
    let mut definitions = BTreeMap::new();
    let mut main = None;
    for unit in &units {
        let key = unit.name.text.to_ascii_uppercase();
        if types.contains_key(&key) {
            return Err(Diagnostic::new(
                "E_DUPLICATE",
                unit.name.at,
                "程序单元与结构体同名",
            ));
        }
        if unit.main {
            if main.replace(unit).is_some() {
                return Err(Diagnostic::new(
                    "E_PARSE",
                    unit.name.at,
                    "只能有一个 PROGRAM 入口",
                ));
            }
        } else if matches!(key.as_str(), "TON" | "TOF" | "TP" | "CTU" | "R_TRIG")
            || definitions.insert(key, unit).is_some()
        {
            return Err(Diagnostic::new(
                "E_DUPLICATE",
                unit.name.at,
                "功能块类型重复或与内置类型同名",
            ));
        }
    }
    if let Some(entry) = main {
        if definitions.contains_key(&entry.name.text.to_ascii_uppercase()) {
            return Err(Diagnostic::new(
                "E_DUPLICATE",
                entry.name.at,
                "PROGRAM 与功能块类型同名",
            ));
        }
    }
    let unit = match main {
        Some(entry) => entry,
        None if units.len() == 1 => &units[0],
        None => {
            return Err(Diagnostic::new(
                "E_PARSE",
                units[0].name.at,
                "多个功能块需要一个 PROGRAM 入口",
            ))
        }
    };
    let mut c = Compiler::new(&types, &definitions, unit);
    c.declare(unit)?;
    c.body(unit)?;
    // Validate unused definitions without exporting their storage or instructions.
    for (key, definition) in &definitions {
        if !c.checked.contains(key) {
            let mut scratch = Compiler::new(&types, &definitions, definition);
            scratch.declare(definition)?;
            scratch.body(definition)?;
            c.checked.extend(scratch.checked);
        }
    }
    for (key, record) in &types {
        if !c.checked_types.contains(key) {
            let mut scratch = Compiler::new(&types, &definitions, unit);
            scratch.record(record, &record.name.text, Scope::Local, None)?;
            c.checked_types.extend(scratch.checked_types);
        }
    }
    Ok(c.program)
}
struct Compiler<'a> {
    program: Program,
    scopes: Vec<Scope>,
    owners: Vec<usize>,
    types: &'a BTreeMap<String, &'a Record>,
    checked_types: BTreeSet<String>,
    record_stack: Vec<Location>,
    records: BTreeSet<String>,
    arrays: BTreeMap<String, Arc<Array>>,
    definitions: &'a BTreeMap<String, &'a Unit>,
    instances: BTreeMap<usize, &'a Unit>,
    prefix: String,
    active: Vec<Location>,
    checked: BTreeSet<String>,
    depth: usize,
    expression_nodes: usize,
}
impl<'a> Compiler<'a> {
    fn new(
        types: &'a BTreeMap<String, &'a Record>,
        definitions: &'a BTreeMap<String, &'a Unit>,
        unit: &Unit,
    ) -> Self {
        Self {
            definitions,
            types,
            owners: Vec::new(),
            checked_types: BTreeSet::new(),
            record_stack: Vec::new(),
            records: BTreeSet::new(),
            instances: BTreeMap::new(),
            prefix: String::new(),
            active: Vec::new(),
            checked: BTreeSet::new(),
            depth: 0,
            expression_nodes: 0,
            program: Program {
                name: unit.name.text.clone(),
                variables: Vec::new(),
                names: BTreeMap::new(),
                code: Vec::new(),
                blocks: Vec::new(),
            },
            scopes: Vec::new(),
            arrays: BTreeMap::new(),
        }
    }
    fn scalar_type(key: &str) -> Option<Type> {
        match key {
            "BOOL" => Some(Type::Bool),
            "INT" => Some(Type::Int),
            "TIME" => Some(Type::Time),
            _ => None,
        }
    }
    fn initial(&mut self, declaration: &Declaration, ty: Type) -> Result<Value, Diagnostic> {
        Ok(if let Some(ref expression) = declaration.initial {
            let (actual, ops) = self.expression(expression)?;
            if actual != ty {
                return Err(Diagnostic::new(
                    "E_TYPE",
                    expression.at,
                    "初值与声明类型不一致",
                ));
            }
            if ops
                .iter()
                .any(|op| matches!(op, ExprOp::Load(_) | ExprOp::Index(_)))
            {
                return Err(Diagnostic::new(
                    "E_INITIAL",
                    expression.at,
                    "初值目前只支持常量表达式",
                ));
            }
            evaluate(&ops, &[], &mut Vec::new())?
        } else {
            match ty {
                Type::Bool => Value::Bool(false),
                Type::Int => Value::Int(0),
                Type::Time => Value::Time(0),
            }
        })
    }
    fn array(
        &mut self,
        path: &str,
        bounds: (i16, i16),
        ty: Type,
        scope: Scope,
        value: Value,
        at: Location,
    ) -> Result<(), Diagnostic> {
        let (low, high) = bounds;
        let base = self.program.variables.len();
        if (i32::from(high) - i32::from(low) + 1) as usize > 2048 - base {
            return Err(Diagnostic::new("E_LIMIT", at, "展开数组后变量数超过 2048"));
        }
        for i in low..=high {
            self.add_variable(
                path.replacen("[]", &format!("[{i}]"), 1),
                ty,
                scope,
                value,
                at,
            )?;
        }
        self.arrays.insert(
            path.to_ascii_uppercase(),
            Arc::new(Array {
                name: path.replace("[]", ""),
                base,
                low,
                high,
            }),
        );
        Ok(())
    }
    // Store each leaf field in its own contiguous range. Existing array checks,
    // input sampling, scan evidence and snapshots then work for records as well.
    fn record(
        &mut self,
        record: &Record,
        path: &str,
        scope: Scope,
        bounds: Option<(i16, i16)>,
    ) -> Result<(), Diagnostic> {
        if self.record_stack.contains(&record.name.at) {
            return Err(Diagnostic::new(
                "E_RECURSION",
                record.name.at,
                "结构体不能直接或间接包含自身",
            ));
        }
        if self.record_stack.len() >= 16 {
            return Err(Diagnostic::new(
                "E_LIMIT",
                record.name.at,
                "结构体嵌套超过 16 层",
            ));
        }
        self.record_stack.push(record.name.at);
        self.checked_types
            .insert(record.name.text.to_ascii_uppercase());
        self.records.insert(path.to_ascii_uppercase());
        let mut names = BTreeSet::new();
        for field in &record.fields {
            let at = field.type_name.at;
            let key = field.type_name.text.to_ascii_uppercase();
            if bounds.is_some() && field.bounds.is_some() {
                return Err(Diagnostic::new("E_DECL", at, "同一字段路径只支持一维数组"));
            }
            let range = field.bounds.or(bounds);
            if field.initial.is_some() && (field.bounds.is_some() || self.types.contains_key(&key))
            {
                return Err(Diagnostic::new("E_INITIAL", at, "只能设置标量字段初值"));
            }
            for name in &field.names {
                if !names.insert(name.text.to_ascii_uppercase()) {
                    return Err(Diagnostic::new(
                        "E_DUPLICATE",
                        name.at,
                        format!("重复字段 {}", name.text),
                    ));
                }
                let mut full = format!("{path}.{}", name.text);
                if field.bounds.is_some() {
                    full.push_str("[]");
                }
                if full.len() > 1024 {
                    return Err(Diagnostic::new(
                        "E_LIMIT",
                        name.at,
                        "字段路径超过 1024 字符",
                    ));
                }
                if let Some(ty) = Self::scalar_type(&key) {
                    let value = self.initial(field, ty)?;
                    if let Some(range) = range {
                        self.array(&full, range, ty, scope, value, at)?;
                    } else {
                        self.add_variable(full, ty, scope, value, at)?;
                    }
                } else if let Some(child) = self.types.get(&key) {
                    self.record(child, &full, scope, range)?;
                } else {
                    return Err(Diagnostic::new(
                        "E_TYPE",
                        at,
                        format!("不支持的字段类型 {key}"),
                    ));
                }
            }
        }
        self.record_stack.pop();
        Ok(())
    }
    fn declare(&mut self, unit: &Unit) -> Result<BTreeMap<String, usize>, Diagnostic> {
        self.active.push(unit.name.at);
        let mut reserved = BTreeSet::new();
        let mut inputs = BTreeMap::new();
        for declaration in &unit.declarations {
            let at = declaration.type_name.at;
            let key = declaration.type_name.text.to_ascii_uppercase();
            let ty = Self::scalar_type(&key);
            let record = self.types.get(&key).copied();
            if declaration.bounds.is_some() {
                if ty.is_none() && record.is_none() {
                    return Err(Diagnostic::new(
                        "E_TYPE",
                        at,
                        "数组元素只支持 BOOL、INT、TIME 或结构体",
                    ));
                }
                if declaration.initial.is_some() {
                    return Err(Diagnostic::new(
                        "E_INITIAL",
                        at,
                        "数组采用默认初值，请逐个元素赋值",
                    ));
                }
                if !unit.main && declaration.scope == Scope::Input {
                    return Err(Diagnostic::new("E_DECL", at, "功能块输入请传入单个元素"));
                }
            }
            for name in &declaration.names {
                if !reserved.insert(name.text.to_ascii_uppercase()) {
                    return Err(Diagnostic::new(
                        "E_DUPLICATE",
                        name.at,
                        format!("重复声明 {}", name.text),
                    ));
                }
                let full = format!("{}{}", self.prefix, name.text);
                if full.len() > 1024 {
                    return Err(Diagnostic::new(
                        "E_LIMIT",
                        name.at,
                        "变量完整路径超过 1024 字符",
                    ));
                }
                if let Some(ty) = ty {
                    let value = self.initial(declaration, ty)?;
                    if let Some(bounds) = declaration.bounds {
                        self.array(
                            &format!("{full}[]"),
                            bounds,
                            ty,
                            declaration.scope,
                            value,
                            at,
                        )?;
                        continue;
                    }
                    let slot = self.add_variable(full, ty, declaration.scope, value, at)?;
                    if declaration.scope == Scope::Input {
                        inputs.insert(name.text.to_ascii_uppercase(), slot);
                    }
                } else if let Some(record) = record {
                    if !unit.main && declaration.scope == Scope::Input {
                        return Err(Diagnostic::new("E_DECL", at, "功能块输入请传入单个字段"));
                    }
                    if declaration.initial.is_some() {
                        return Err(Diagnostic::new(
                            "E_INITIAL",
                            at,
                            "请在结构体类型中设置字段初值",
                        ));
                    }
                    let path = if declaration.bounds.is_some() {
                        format!("{full}[]")
                    } else {
                        full
                    };
                    self.record(record, &path, declaration.scope, declaration.bounds)?;
                } else {
                    if declaration.scope != Scope::Local || declaration.initial.is_some() {
                        return Err(Diagnostic::new(
                            "E_DECL",
                            at,
                            "功能块必须在 VAR 中声明，且不能指定初值",
                        ));
                    }
                    if let Some(&child) = self
                        .definitions
                        .get(&declaration.type_name.text.to_ascii_uppercase())
                    {
                        if self.active.contains(&child.name.at) {
                            return Err(Diagnostic::new(
                                "E_RECURSION",
                                at,
                                "功能块不能直接或间接递归实例化",
                            ));
                        }
                        if self.active.len() >= 17 || self.instances.len() >= 2048 {
                            return Err(Diagnostic::new(
                                "E_LIMIT",
                                at,
                                "功能块嵌套超过 16 层或实例超过 2048 个",
                            ));
                        }
                        let index = self.program.blocks.len();
                        self.instances.insert(index, child);
                        self.program.blocks.push(Block {
                            name: full.clone(),
                            kind: BlockKind::Custom,
                            pins: BTreeMap::new(),
                        });
                        let parent = std::mem::replace(&mut self.prefix, format!("{full}."));
                        self.program.blocks[index].pins = self.declare(child)?;
                        self.prefix = parent;
                        continue;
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
                        let slot = self.add_variable(
                            format!("{}.{}", full, field),
                            ty,
                            Scope::Pin,
                            default,
                            at,
                        )?;
                        pins.insert(field.to_owned(), slot);
                    }
                    self.program.blocks.push(Block {
                        name: full,
                        kind,
                        pins,
                    });
                }
            }
        }
        self.active.pop();
        Ok(inputs)
    }
    fn body(&mut self, unit: &Unit) -> Result<(), Diagnostic> {
        if !unit.main {
            self.checked.insert(unit.name.text.to_ascii_uppercase());
        }
        self.statements(&unit.body)
    }
    fn resolve(
        &mut self,
        name: &str,
        index: Option<&Expr>,
        at: Location,
    ) -> Result<(usize, Target), Diagnostic> {
        let full = format!("{}{}", self.prefix, name);
        let (slot, target) = if let Some(array) =
            self.arrays.get(&full.to_ascii_uppercase()).cloned()
        {
            let expr = index.ok_or_else(|| Diagnostic::new("E_INDEX", at, "数组需要指定下标"))?;
            let (ty, ops) = self.expression(expr)?;
            if ty != Type::Int {
                return Err(Diagnostic::new("E_TYPE", expr.at, "数组下标必须为 INT"));
            }
            let base = array.base;
            let access = Access { array, at: expr.at };
            let target = if ops
                .iter()
                .any(|op| matches!(op, ExprOp::Load(_) | ExprOp::Index(_)))
            {
                Target::Indexed(access, ops)
            } else {
                let value = evaluate(&ops, &[], &mut Vec::new())?;
                Target::Direct(access.slot(value, "E_BOUNDS")?)
            };
            (base, target)
        } else {
            let key = full.to_ascii_uppercase();
            if self.records.contains(&key) {
                return Err(Diagnostic::new("E_FIELD", at, "请指定结构体的具体字段"));
            }
            if let Some(&slot) = self.program.names.get(&key) {
                (slot, Target::Direct(slot))
            } else {
                let mut parent = key.as_str();
                loop {
                    let indexed = format!("{parent}[]");
                    if self.arrays.contains_key(&indexed) || self.records.contains(&indexed) {
                        return Err(Diagnostic::new("E_INDEX", at, "数组需要指定下标"));
                    }
                    if let Some(scalar) = parent.strip_suffix("[]") {
                        if self.program.names.contains_key(scalar) || self.records.contains(scalar)
                        {
                            return Err(Diagnostic::new("E_INDEX", at, "非数组变量不能使用下标"));
                        }
                    }
                    if self.records.contains(parent) {
                        return Err(Diagnostic::new(
                            "E_FIELD",
                            at,
                            format!("未声明的结构体字段 {full}"),
                        ));
                    }
                    let Some((next, _)) = parent.rsplit_once('.') else {
                        break;
                    };
                    parent = next;
                }
                return Err(Diagnostic::new(
                    "E_NAME",
                    at,
                    format!("未声明的变量 {full}"),
                ));
            }
        };
        // Only the immediately enclosing caller can read an instance output.
        let owner = self.owners[slot];
        if owner != self.prefix.len() {
            let direct = name
                .split_once('.')
                .is_some_and(|(root, _)| self.prefix.len() + root.len() + 1 == owner);
            if !direct || self.scopes[slot] != Scope::Output {
                return Err(Diagnostic::new("E_PIN", at, "只能读取自定义功能块的输出"));
            }
        }
        Ok((slot, target))
    }
    fn load(
        &mut self,
        name: &str,
        index: Option<&Expr>,
        at: Location,
    ) -> Result<(Type, Expression), Diagnostic> {
        let (slot, target) = self.resolve(name, index, at)?;
        let code = match target {
            Target::Direct(i) => vec![ExprOp::Load(i)],
            Target::Indexed(access, mut ops) => {
                ops.push(ExprOp::Index(access));
                ops
            }
        };
        Ok((self.program.variables[slot].ty, code))
    }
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
            scope: if !self.prefix.is_empty() {
                "pin"
            } else {
                match scope {
                    Scope::Input => "input",
                    Scope::Output => "output",
                    Scope::Local => "local",
                    Scope::Pin => "pin",
                }
            },
            initial,
        });
        self.scopes.push(scope);
        self.owners.push(self.prefix.len());
        Ok(index)
    }
    fn expression(&mut self, expr: &Expr) -> Result<(Type, Expression), Diagnostic> {
        // Inlining can multiply expressions independently of the instruction count.
        self.expression_nodes += 1;
        if self.expression_nodes > 100_000 {
            return Err(Diagnostic::new(
                "E_LIMIT",
                expr.at,
                "展开后表达式节点超过 100000 个",
            ));
        }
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
                    self.load(name, None, expr.at)
                }
            }
            ExprKind::Index(name, index) => self.load(name, Some(index), expr.at),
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
        self.depth += 1;
        if self.depth > 64 {
            return Err(Diagnostic::new(
                "E_LIMIT",
                statements
                    .first()
                    .map_or(Location { line: 1, column: 1 }, |s| s.at),
                "展开后语句嵌套超过 64 层",
            ));
        }
        for statement in statements {
            let at = statement.at;
            match &statement.kind {
                StatementKind::Assign(name, subscript, expr) => {
                    let (index, target) = self.resolve(name, subscript.as_ref(), at)?;
                    if self.owners[index] != self.prefix.len()
                        || matches!(self.scopes[index], Scope::Input | Scope::Pin)
                    {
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
                    self.emit(at, Op::Store(target, code));
                }
                StatementKind::Call(name, args) => {
                    let full = format!("{}{}", self.prefix, name);
                    if name.contains('.') {
                        return Err(Diagnostic::new("E_CALL", at, "不能调用实例的内部功能块"));
                    }
                    let index = self
                        .program
                        .blocks
                        .iter()
                        .position(|b| b.name.eq_ignore_ascii_case(&full))
                        .ok_or_else(|| {
                            Diagnostic::new("E_CALL", at, format!("未声明的功能块实例 {name}"))
                        })?;
                    let block = &self.program.blocks[index];
                    let custom_inputs: Vec<_>;
                    let required: &[&str] = match block.kind {
                        BlockKind::Ton | BlockKind::Tof | BlockKind::Tp => &["IN", "PT"],
                        BlockKind::Edge => &["CLK"],
                        BlockKind::Ctu => &["CU", "RESET", "PV"],
                        BlockKind::Custom => {
                            custom_inputs = block.pins.keys().map(String::as_str).collect();
                            &custom_inputs
                        }
                    };
                    let mut seen = BTreeSet::new();
                    let mut bindings = Vec::new();
                    for (pin, expr) in args {
                        let key = pin.text.to_ascii_uppercase();
                        if !required.contains(&key.as_str()) || !seen.insert(key.clone()) {
                            return Err(Diagnostic::new(
                                "E_PIN",
                                pin.at,
                                "未知、只读或重复的功能块参数",
                            ));
                        }
                        bindings.push((block.pins[&key], key, expr));
                    }
                    if seen.len() != required.len() {
                        return Err(Diagnostic::new(
                            "E_PIN",
                            at,
                            format!("必须提供参数 {}", required.join(", ")),
                        ));
                    }
                    let prefix = format!("{}.", block.name);
                    let mut code = Vec::new();
                    for (slot, key, expr) in bindings {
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
                    self.emit(at, Op::Call(index, code));
                    // Inline each call site, reusing instance slots across calls and scans.
                    if let Some(&unit) = self.instances.get(&index) {
                        let parent = std::mem::replace(&mut self.prefix, prefix);
                        self.body(unit)?;
                        self.prefix = parent;
                    }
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
        self.depth -= 1;
        Ok(())
    }
}

pub(crate) fn evaluate(
    code: &[ExprOp],
    memory: &[Value],
    reads: &mut Vec<(usize, Value)>,
) -> Result<Value, Diagnostic> {
    let mut stack = Vec::new();
    for op in code {
        match op {
            ExprOp::Constant(v) => stack.push(*v),
            ExprOp::Load(i) => {
                reads.push((*i, memory[*i]));
                stack.push(memory[*i]);
            }
            ExprOp::Index(access) => {
                let i = access.slot(stack.pop().expect("validated index"), "R_BOUNDS")?;
                reads.push((i, memory[i]));
                stack.push(memory[i]);
            }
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

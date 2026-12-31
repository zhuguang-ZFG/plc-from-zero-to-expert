use crate::{Diagnostic, Location};
#[derive(Debug, Clone)]
pub(crate) struct Token {
    pub text: String,
    pub at: Location,
}
pub(crate) fn lex(source: &str) -> Result<Vec<Token>, Diagnostic> {
    if source.len() > 262_144 {
        return Err(Diagnostic::new(
            "E_LIMIT",
            Location { line: 1, column: 1 },
            "源码不能超过 256 KiB",
        ));
    }
    let chars: Vec<char> = source.chars().collect();
    let (mut i, mut line, mut column) = (0, 1, 1);
    let mut tokens = Vec::new();
    while i < chars.len() {
        let c = chars[i];
        let at = Location { line, column };
        if c.is_whitespace() || (i == 0 && c as u32 == 0xfeff) {
            if c as u32 == 10 {
                line += 1;
                column = 1;
            } else {
                column += 1;
            }
            i += 1;
            continue;
        }
        if c == '/' && chars.get(i + 1) == Some(&'/') {
            while i < chars.len() && chars[i] as u32 != 10 {
                i += 1;
                column += 1;
            }
            continue;
        }
        if c == '(' && chars.get(i + 1) == Some(&'*') {
            i += 2;
            column += 2;
            let mut depth = 1;
            while i < chars.len() && depth > 0 {
                if chars[i] == '(' && chars.get(i + 1) == Some(&'*') {
                    depth += 1;
                    i += 2;
                    column += 2;
                } else if chars[i] == '*' && chars.get(i + 1) == Some(&')') {
                    depth -= 1;
                    i += 2;
                    column += 2;
                } else {
                    if chars[i] as u32 == 10 {
                        line += 1;
                        column = 1;
                    } else {
                        column += 1;
                    }
                    i += 1;
                }
            }
            if depth != 0 {
                return Err(Diagnostic::new("E_LEX", at, "注释缺少 *)"));
            }
            continue;
        }
        let start = i;
        if c.is_ascii_alphanumeric() || c == '_' {
            i += 1;
            while i < chars.len()
                && (chars[i].is_ascii_alphanumeric() || chars[i] == '_' || chars[i] == '#')
            {
                i += 1;
            }
        } else if matches!(
            (c, chars.get(i + 1)),
            ('.', Some('.')) | (':', Some('=')) | ('<', Some('=' | '>')) | ('>', Some('='))
        ) {
            i += 2;
        } else if "[]():;,=<>+-*/.".contains(c) {
            i += 1;
        } else {
            return Err(Diagnostic::new("E_LEX", at, format!("不支持的字符 {c:?}")));
        }
        column += i - start;
        tokens.push(Token {
            text: chars[start..i].iter().collect(),
            at,
        });
        if tokens.len() > 30_000 {
            return Err(Diagnostic::new("E_LIMIT", at, "Token 数超过 30000"));
        }
    }
    tokens.push(Token {
        text: String::new(),
        at: Location { line, column },
    });
    Ok(tokens)
}

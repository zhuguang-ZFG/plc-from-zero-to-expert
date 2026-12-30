//! Small length-delimited ABI: UTF-8 input bytes, command, UTF-8 JSON result.
//! No raw pointer dereference or unsafe memory is needed.
use crate::session::Session;
use crate::{Diagnostic, Location};
use std::cell::RefCell;
#[derive(Default)]
struct Bridge {
    input: Vec<u8>,
    output: Vec<u8>,
    session: Session,
    too_large: bool,
}
thread_local! { static BRIDGE: RefCell<Bridge> = RefCell::new(Bridge::default()); }
#[no_mangle]
pub extern "C" fn plc_input_clear() {
    BRIDGE.with(|b| {
        let mut b = b.borrow_mut();
        b.input.clear();
        b.too_large = false;
    });
}
#[no_mangle]
pub extern "C" fn plc_input_byte(value: u32) {
    BRIDGE.with(|b| {
        let mut b = b.borrow_mut();
        if b.input.len() < 262_144 && value <= 255 {
            b.input.push(value as u8);
        } else {
            b.too_large = true;
        }
    });
}
#[no_mangle]
pub extern "C" fn plc_dispatch(operation: u32) {
    BRIDGE.with(|b| {
        let mut b = b.borrow_mut();
        let input = if b.too_large {
            Err(Diagnostic::new("E_LIMIT", Location::default(), "输入过长"))
        } else {
            String::from_utf8(b.input.clone())
                .map_err(|_| Diagnostic::new("E_UTF8", Location::default(), "需要 UTF-8"))
        };
        let reply = match input {
            Ok(input) => b.session.dispatch(operation, &input),
            Err(error) => {
                if operation == 0 {
                    b.session = Session::default();
                }
                b.session.reply(Err(error))
            }
        };
        b.output = reply.into_bytes();
    });
}
#[no_mangle]
pub extern "C" fn plc_result_ptr() -> *const u8 {
    BRIDGE.with(|b| b.borrow().output.as_ptr())
}
#[no_mangle]
pub extern "C" fn plc_result_len() -> usize {
    BRIDGE.with(|b| b.borrow().output.len())
}

FUNCTION_BLOCK FB_SequenceLesson
VAR_INPUT
    xStartEvent, xResetEvent : BOOL; // accepted one-call events; suppress startup events upstream
    xStop, xHome, xEnd : BOOL;
    xPermit : BOOL;
END_VAR
VAR_OUTPUT
    state : INT := 0; // lesson domain: 0, 10, 20, 30, 90
    xExtend, xRetract : BOOL;
END_VAR
VAR
    oldState, nextState : INT;
END_VAR

// N10: snapshot once; initialize the candidate on EVERY call.
oldState := state;
nextState := oldState;

// N20: ordinary transition, all selectors read the snapshot.
IF (oldState = 0) AND xStartEvent AND NOT xResetEvent AND xHome THEN
    nextState := 10;
END_IF;

// N30: reached the front endpoint.
IF (oldState = 10) AND xEnd THEN
    nextState := 20;
END_IF;

// N40: reached home.
IF (oldState = 20) AND xHome THEN
    nextState := 30;
END_IF;

// N50: done is visible for one call.
IF oldState = 30 THEN
    nextState := 0;
END_IF;

// N61: stop overrides ordinary transitions, but cannot clear a latched fault.
IF (oldState <> 90) AND xStop THEN
    nextState := 0;
END_IF;

// N62: only a fresh reset at home can leave the old fault state.
IF (oldState = 90) AND xResetEvent AND xHome THEN
    nextState := 0;
END_IF;

// N63: active causes override ALL previous candidates, including reset.
IF NOT xPermit OR (xHome AND xEnd) THEN
    nextState := 90;
END_IF;

// N70: the persistent state has exactly one runtime writer.
state := nextState;

// N80: ordinary coils, one writer each; no real hardware is mapped here.
xExtend := state = 10;

// N90: physical I/O refresh is outside this teaching block.
xRetract := state = 20;
END_FUNCTION_BLOCK

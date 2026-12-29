FUNCTION_BLOCK FB_Station
VAR_INPUT
    xEnable, xPartInPlace, xStartCmd, xStop, xReset : BOOL;
    xFbClosed, xFbOpen : BOOL;
    stCfg : ST_Recipe;
END_VAR
VAR_OUTPUT
    xClampCmd, xFault, xDone : BOOL;
    eState : E_StationState := E_StationState.WaitPart;
END_VAR
VAR
    oldState, nextState : E_StationState := E_StationState.WaitPart;
    fbClamp : FB_Clamp;
    tonDwell, tonWork : TON;
    rtStart, rtReset : R_TRIG;
    xSynced, xStartEvent, xResetEvent, xRequest, xCycleActive : BOOL;
END_VAR

rtStart(CLK := xStartCmd);
rtReset(CLK := xReset);
xStartEvent := rtStart.Q AND xSynced;
xResetEvent := rtReset.Q AND xSynced;
xSynced := TRUE;
oldState := eState;
nextState := oldState;

// Use old state for child commands; no constants in place of feedback.
xRequest := xEnable AND NOT xStop AND NOT xResetEvent
    AND ((oldState = E_StationState.Clamp) OR (oldState = E_StationState.Dwell)
    OR (oldState = E_StationState.Assemble));
fbClamp(xCmd := xRequest, xFbClosed := xFbClosed, xFbOpen := xFbOpen);
tonDwell(IN := (oldState = E_StationState.Dwell) AND xRequest
    AND fbClamp.xClosed, PT := stCfg.tClampDwell);
tonWork(IN := (oldState = E_StationState.Assemble) AND xRequest
    AND fbClamp.xClosed, PT := stCfg.tAssemble);

// Current faults dominate every reset or transition. Keep fault state latched.
IF NOT xEnable OR fbClamp.xFault THEN
    xCycleActive := FALSE;
    nextState := E_StationState.Fault;
ELSIF oldState = E_StationState.Fault THEN
    IF xResetEvent AND fbClamp.xOpen THEN
        nextState := E_StationState.WaitPart;
    END_IF;
ELSIF xStop OR xResetEvent THEN
    xCycleActive := FALSE;
    // Ordinary stop requests opening; Release verifies the open feedback.
    nextState := E_StationState.Release;
ELSE
    CASE oldState OF
    E_StationState.WaitPart:
        IF xStartEvent AND xPartInPlace AND fbClamp.xOpen THEN
            xCycleActive := TRUE;
            nextState := E_StationState.Clamp;
        END_IF;
    E_StationState.Clamp:
        IF fbClamp.xClosed THEN nextState := E_StationState.Dwell; END_IF;
    E_StationState.Dwell:
        IF NOT fbClamp.xClosed THEN nextState := E_StationState.Fault;
        ELSIF tonDwell.Q THEN nextState := E_StationState.Assemble;
        END_IF;
    E_StationState.Assemble:
        IF NOT fbClamp.xClosed THEN nextState := E_StationState.Fault;
        ELSIF tonWork.Q THEN nextState := E_StationState.Release;
        END_IF;
    E_StationState.Release:
        IF fbClamp.xOpen THEN
            IF xCycleActive THEN nextState := E_StationState.Done;
            ELSE nextState := E_StationState.WaitPart;
            END_IF;
        END_IF;
    E_StationState.Done:
        nextState := E_StationState.WaitPart;
    ELSE
        nextState := E_StationState.Fault;
    END_CASE;
END_IF;

eState := nextState;
xFault := eState = E_StationState.Fault;
// Deliberately start motion on the call AFTER entering Clamp.
xClampCmd := xRequest AND fbClamp.xOut AND NOT xFault
    AND ((eState = E_StationState.Clamp) OR (eState = E_StationState.Dwell)
    OR (eState = E_StationState.Assemble));
xDone := eState = E_StationState.Done;
END_FUNCTION_BLOCK

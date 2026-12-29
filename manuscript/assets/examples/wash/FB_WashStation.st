FUNCTION_BLOCK FB_WashStation
VAR_INPUT
    xStart, xStop, xReset, xPause, xResume : BOOL;
    xEStopNC, xDoorClosed, xPartPresent, xPumpFb, xAllStopped : BOOL;
    rLevel_pct, rTemp_C : REAL;
    rLevelSet_pct : REAL := 80.0;
    rTempSet_C : REAL := 60.0;
    rTempMax_C : REAL := 75.0;
    tPumpFeedback : TIME := T#1S;
END_VAR
VAR_OUTPUT
    xValveIn, xHeater, xPump, xValveDrain, xFan, xCycleDone : BOOL;
    wFaultCode : WORD;
    eState : E_WashState := ST_Init;
END_VAR
VAR
    oldState, nextState : E_WashState := ST_Init;
    eResumeState : E_WashState := ST_Idle;
    rtStart, rtReset, rtResume : R_TRIG;
    xSynced, xStartEvent, xResetEvent, xResumeEvent : BOOL;
    xPermit, xTiming : BOOL;
    tonFill, tonHeat, tonSpray, tonDrain, tonDry, tonPumpFb : TON;
END_VAR

// N10: observe every button every call; ignore held buttons on first call.
rtStart(CLK := xStart);
rtReset(CLK := xReset);
rtResume(CLK := xResume);
xStartEvent := rtStart.Q AND xSynced;
xResetEvent := rtReset.Q AND xSynced;
xResumeEvent := rtResume.Q AND xSynced;
xSynced := TRUE;
oldState := eState;
nextState := oldState;
xPermit := xEStopNC AND xDoorClosed AND (rTemp_C <= rTempMax_C);
xTiming := xPermit AND NOT xStop AND NOT xPause;

// N20: independent timers, once per call; pause resets phase elapsed time.
tonFill(IN := (oldState = ST_Fill) AND xTiming, PT := T#30S);
tonHeat(IN := (oldState = ST_Heat) AND xTiming, PT := T#120S);
tonSpray(IN := (oldState = ST_Spray) AND xTiming, PT := T#60S);
tonDrain(IN := (oldState = ST_Drain) AND xTiming, PT := T#40S);
tonDry(IN := (oldState = ST_Dry) AND xTiming, PT := T#90S);
tonPumpFb(IN := (oldState = ST_Spray) AND xTiming AND NOT xPumpFb,
          PT := tPumpFeedback);

// N30: common fault > latched fault > stop > pause > normal transition.
IF NOT xPermit THEN
    nextState := ST_Fault;
    IF oldState <> ST_Fault THEN
        IF NOT xEStopNC THEN wFaultCode := 16#0001;
        ELSIF NOT xDoorClosed THEN wFaultCode := 16#0002;
        ELSE wFaultCode := 16#0004;
        END_IF;
    END_IF;
ELSIF oldState = ST_Fault THEN
    IF xResetEvent AND xAllStopped AND NOT xPumpFb AND (rLevel_pct <= 5.0) THEN
        wFaultCode := 0;
        nextState := ST_Resetting;
    END_IF;
ELSIF xStop THEN
    nextState := ST_Resetting;
ELSIF xPause AND ((oldState = ST_DoorCheck) OR (oldState = ST_Fill)
    OR (oldState = ST_Heat) OR (oldState = ST_Spray)
    OR (oldState = ST_Drain) OR (oldState = ST_Dry)) THEN
    eResumeState := oldState;
    nextState := ST_Paused;
ELSE
    CASE oldState OF
    ST_Init:
        nextState := ST_Idle;
    ST_Idle:
        IF xStartEvent AND NOT xResetEvent AND xPartPresent THEN
            nextState := ST_DoorCheck;
        END_IF;
    ST_DoorCheck:
        IF xPartPresent THEN nextState := ST_Fill;
        ELSE wFaultCode := 16#0010; nextState := ST_Fault;
        END_IF;
    ST_Fill:
        IF rLevel_pct >= rLevelSet_pct THEN nextState := ST_Heat;
        ELSIF tonFill.Q THEN wFaultCode := 16#0020; nextState := ST_Fault;
        END_IF;
    ST_Heat:
        IF rTemp_C >= rTempSet_C THEN nextState := ST_Spray;
        ELSIF tonHeat.Q THEN wFaultCode := 16#0030; nextState := ST_Fault;
        END_IF;
    ST_Spray:
        IF tonPumpFb.Q THEN wFaultCode := 16#0040; nextState := ST_Fault;
        ELSIF tonSpray.Q THEN nextState := ST_Drain;
        END_IF;
    ST_Drain:
        IF rLevel_pct <= 5.0 THEN nextState := ST_Dry;
        ELSIF tonDrain.Q THEN wFaultCode := 16#0050; nextState := ST_Fault;
        END_IF;
    ST_Dry:
        IF tonDry.Q THEN nextState := ST_Done; END_IF;
    ST_Done:
        IF xStartEvent AND NOT xResetEvent AND xPartPresent THEN
            nextState := ST_DoorCheck;
        END_IF;
    ST_Paused:
        IF xResumeEvent AND NOT xResetEvent AND NOT xPause AND xPartPresent THEN
            nextState := eResumeState;
        END_IF;
    ST_Resetting:
        // Outputs stay off; emptying/recovery is a separate supervised procedure.
        IF xAllStopped AND NOT xPumpFb AND (rLevel_pct <= 5.0) THEN
            nextState := ST_Idle;
        END_IF;
    ELSE
        wFaultCode := 16#FFFF;
        nextState := ST_Fault;
    END_CASE;
END_IF;

// N40: commit once, then decode; a new fault/stop removes commands this call.
eState := nextState;
xValveIn := (eState = ST_Fill) AND xPermit AND NOT xStop;
xHeater := (eState = ST_Heat) AND xPermit AND NOT xStop;
xPump := (eState = ST_Spray) AND xPermit AND NOT xStop;
xValveDrain := (eState = ST_Drain) AND xPermit AND NOT xStop;
xFan := (eState = ST_Dry) AND xPermit AND NOT xStop;
xCycleDone := eState = ST_Done;
END_FUNCTION_BLOCK

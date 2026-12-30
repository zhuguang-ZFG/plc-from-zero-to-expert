FUNCTION_BLOCK FB_QualifiedBatch
VAR_INPUT
    xPhotoBlocked, xEnable, xResetEvent : BOOL;
END_VAR
VAR_OUTPUT
    xConfirmed, xClear, xCountEvent : BOOL;
    xArmed : BOOL := FALSE;
    iCount : INT := 0;
    xBatchFull : BOOL;
END_VAR
VAR
    tonBlocked, tonClear : TON;
    rtBlocked : R_TRIG;
END_VAR

// N10: call every instance on every cycle; fixed positive teaching thresholds.
tonBlocked(IN := xPhotoBlocked, PT := T#20MS);
tonClear(IN := NOT xPhotoBlocked, PT := T#20MS);
xConfirmed := tonBlocked.Q;
xClear := tonClear.Q;

// N20: the event detector sees the confirmed level, never an enable-gated level.
rtBlocked(CLK := xConfirmed);

// N30: reset cancels permission; only an observed stable clear can re-arm.
IF xResetEvent THEN
    xArmed := FALSE;
ELSIF xClear THEN
    xArmed := TRUE;
END_IF;

// N40: enable accepts an event; it does not manufacture a clock edge.
xCountEvent := rtBlocked.Q AND xArmed AND xEnable AND NOT xResetEvent;

// N50: consume the confirmed arrival even when disabled or already full.
IF rtBlocked.Q THEN
    xArmed := FALSE;
END_IF;

// N60: reset wins. Explicitly cap this lesson's batch count at two.
IF xResetEvent THEN
    iCount := 0;
ELSIF xCountEvent AND (iCount < 2) THEN
    iCount := iCount + 1;
END_IF;
xBatchFull := iCount >= 2;
END_FUNCTION_BLOCK

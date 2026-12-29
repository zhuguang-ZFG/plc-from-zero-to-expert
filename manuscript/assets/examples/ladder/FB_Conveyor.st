FUNCTION_BLOCK FB_Conveyor
VAR_INPUT
    xStart, xStop, xReset : BOOL;
    xEStopNC : BOOL; // monitored permit only; not a safety function
    xPhotoBlocked : BOOL;
    tJamDelay : TIME := T#2S; // precondition: positive; call once per task cycle
END_VAR
VAR_OUTPUT
    xContactorOut, xJam, xRunning : BOOL;
    xFault : BOOL := FALSE;
END_VAR
VAR
    rtStart, rtReset : R_TRIG;
    tonJam : TON;
    xSynced : BOOL := FALSE;
    xStartPulse, xResetPulse, xResetAccepted : BOOL;
    xRunLatch : BOOL := FALSE;
END_VAR

// N10: call edge blocks every cycle; ignore held buttons on first invocation.
rtStart(CLK := xStart);
rtReset(CLK := xReset);
xStartPulse := rtStart.Q AND xSynced;
xResetPulse := rtReset.Q AND xSynced;
xSynced := TRUE;

// N20: use previous run state. A start begins timing on the following call.
tonJam(IN := xRunLatch AND xPhotoBlocked AND xEStopNC, PT := tJamDelay);
xJam := tonJam.Q;

// N30: a rejected reset edge is consumed; clearing the cause alone cannot reset.
xResetAccepted := xResetPulse AND xEStopNC AND NOT xPhotoBlocked AND NOT xJam;

// N40: ordinary coil equation, one writer. New causes dominate reset.
xFault := xJam OR NOT xEStopNC OR (xFault AND NOT xResetAccepted);

// N50: ordinary coil equation, one writer. Reset and start together do not run.
xRunLatch := NOT xFault AND xEStopNC AND NOT xStop AND NOT xResetAccepted
    AND (xRunLatch OR xStartPulse);
xRunning := xRunLatch;

// N60: output image assignment; physical I/O refresh is target dependent.
xContactorOut := xRunLatch AND xEStopNC AND NOT xFault;
END_FUNCTION_BLOCK

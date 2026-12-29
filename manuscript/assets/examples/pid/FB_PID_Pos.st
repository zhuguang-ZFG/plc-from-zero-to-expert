FUNCTION_BLOCK FB_PID_Pos
VAR_INPUT
    rSP, rPV : REAL;
    rTs      : REAL := 0.01; // s
    rKp      : REAL := 3.0;  // positive-gain teaching plant
    rTi      : REAL := 2.0;  // s; 0 disables I
    rTd      : REAL := 0.0;  // s; 0 disables D
    rTf      : REAL := 0.05; // s; D filter, must be >0 when D enabled
    rBias    : REAL := 0.0;
    rManual  : REAL := 0.0;
    rOutMin  : REAL := 0.0;
    rOutMax  : REAL := 100.0;
    xAuto, xReset : BOOL;
END_VAR
VAR_OUTPUT
    rOut, rP, rI, rD : REAL;
    xParamError : BOOL;
END_VAR
VAR
    rErr, rPVPrev, rAlpha, rDRaw, rOutRaw : REAL;
    xInitialized, xAutoPrev : BOOL;
END_VAR

// Preconditions: finite inputs, fixed parameters within a run.
xParamError := (rTs <= 0.0) OR (rKp <= 0.0) OR (rTi < 0.0)
    OR (rTd < 0.0) OR ((rTd > 0.0) AND (rTf <= 0.0))
    OR (rOutMax <= rOutMin);
IF xParamError THEN
    rOut := 0.0; // teaching fallback, NOT a specified equipment-safe output
    rP := 0.0; rI := 0.0; rD := 0.0;
    xInitialized := FALSE;
    xAutoPrev := FALSE;
ELSE
    rErr := rSP - rPV;
    rP := rKp * rErr;
    IF xReset OR NOT xInitialized THEN
        rPVPrev := rPV;
        rD := 0.0;
        rOut := LIMIT(rOutMin, rManual, rOutMax);
        rI := 0.0;
        IF rTi > 0.0 THEN
            rI := rOut - rBias - rP;
        END_IF;
        xInitialized := TRUE;
        xAutoPrev := FALSE;
    ELSE
        IF rTd > 0.0 THEN
            // Derivative of PV avoids a derivative kick on an SP step.
            rDRaw := -rKp * rTd * (rPV - rPVPrev) / rTs;
            rAlpha := rTs / (rTf + rTs);
            rD := rD + rAlpha * (rDRaw - rD);
        ELSE
            rD := 0.0;
        END_IF;
        IF NOT xAuto THEN
            rOut := LIMIT(rOutMin, rManual, rOutMax);
            rI := 0.0;
            IF rTi > 0.0 THEN
                rI := rOut - rBias - rP - rD;
            END_IF;
        ELSE
            IF rTi > 0.0 THEN
                IF NOT xAutoPrev THEN
                    // First automatic invocation tracks the previous applied output.
                    rI := rOut - rBias - rP - rD;
                ELSE
                    rI := rI + rKp * rErr * rTs / rTi;
                END_IF;
            ELSE
                rI := 0.0;
            END_IF;
            rOutRaw := rBias + rP + rI + rD;
            rOut := LIMIT(rOutMin, rOutRaw, rOutMax);
            IF rTi > 0.0 THEN
                // I is in output units: direct projection needs no division by Kp.
                rI := rI + rOut - rOutRaw;
            END_IF;
        END_IF;
        rPVPrev := rPV;
        xAutoPrev := xAuto;
    END_IF;
END_IF;
END_FUNCTION_BLOCK

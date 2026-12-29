PROGRAM PRG_PIDLab
VAR
    fbPlant : FB_FirstOrderPlant;
    fbPID : FB_PID_Pos;
    xReset : BOOL := TRUE; // assert for >=1 invocation before every run
    xInitialized, xDone : BOOL;
    udiStep : UDINT;
    rSP : REAL := 20.0;
    rKp : REAL := 3.0;
    rTi : REAL := 2.0;
    rPeak : REAL := 20.0;
    rOvershoot, rFinalErr, rTailRange : REAL;
    rTailMin, rTailMax : REAL;
    rRiseTime : REAL := -1.0; // -1: threshold not reached in the window
    rT10 : REAL := -1.0;
    rTimeAfterStep : REAL;
    xMetricValid, xRunError : BOOL;
END_VAR

IF xReset OR NOT xInitialized THEN
    fbPlant(rU := 20.0, rInitial := 20.0, rTs := 0.01,
            rTau := 2.0, rK := 1.0, xClr := TRUE);
    fbPID(rSP := 20.0, rPV := 20.0, rKp := rKp, rTi := rTi,
          rTs := 0.01, rTd := 0.0, rBias := 20.0, rManual := 20.0,
          rOutMin := 0.0, rOutMax := 100.0, xAuto := FALSE, xReset := TRUE);
    udiStep := 0; rSP := 20.0; rPeak := 20.0;
    rOvershoot := 0.0; rFinalErr := 0.0; rTailRange := 0.0;
    rTailMin := 100.0; rTailMax := 0.0;
    rT10 := -1.0; rRiseTime := -1.0;
    xDone := FALSE; xMetricValid := FALSE; xRunError := fbPID.xParamError;
    xInitialized := TRUE;
ELSIF NOT xDone THEN
    rSP := 20.0;
    IF udiStep >= 200 THEN rSP := 60.0; END_IF;
    fbPID(rSP := rSP, rPV := fbPlant.rPV, rKp := rKp, rTi := rTi,
          rTs := 0.01, rTd := 0.0, rBias := 20.0, rManual := 20.0,
          rOutMin := 0.0, rOutMax := 100.0, xAuto := TRUE, xReset := FALSE);
    fbPlant(rU := fbPID.rOut, rInitial := 20.0, rTs := 0.01,
            rTau := 2.0, rK := 1.0, xClr := FALSE);
    IF fbPID.xParamError OR fbPlant.xParamError THEN xRunError := TRUE; END_IF;
    // udiStep starts at zero; metrics use the end of this 10 ms interval.
    IF udiStep >= 200 THEN
        rTimeAfterStep := UDINT_TO_REAL(udiStep - 199) * 0.01;
        rPeak := MAX(rPeak, fbPlant.rPV);
        IF (rT10 < 0.0) AND (fbPlant.rPV >= 24.0) THEN rT10 := rTimeAfterStep; END_IF;
        IF (rRiseTime < 0.0) AND (rT10 >= 0.0) AND (fbPlant.rPV >= 56.0) THEN
            rRiseTime := rTimeAfterStep - rT10;
        END_IF;
        rOvershoot := MAX(0.0, (rPeak - 60.0) / 40.0 * 100.0);
        rFinalErr := 60.0 - fbPlant.rPV;
    END_IF;
    // Exactly 200 end-of-interval samples: 18.01..20.00 s.
    IF udiStep >= 1800 THEN
        rTailMin := MIN(rTailMin, fbPlant.rPV);
        rTailMax := MAX(rTailMax, fbPlant.rPV);
        rTailRange := rTailMax - rTailMin;
    END_IF;
    udiStep := udiStep + 1;
    IF udiStep >= 2000 THEN
        xDone := TRUE;
        xMetricValid := NOT xRunError;
    END_IF;
END_IF;
END_PROGRAM

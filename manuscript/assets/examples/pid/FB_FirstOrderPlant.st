FUNCTION_BLOCK FB_FirstOrderPlant
VAR_INPUT
    rU    : REAL;
    rK    : REAL := 1.0;
    rTau  : REAL := 2.0; // s
    rTs   : REAL := 0.01; // s
    rInitial : REAL := 20.0;
    xClr  : BOOL;
END_VAR
VAR_OUTPUT
    rPV : REAL;
    xParamError : BOOL;
END_VAR

xParamError := (rTs <= 0.0) OR (rTau <= 0.0) OR (rK <= 0.0);
IF xClr THEN
    rPV := rInitial;
ELSIF NOT xParamError THEN
    rPV := rPV + rTs / (rTau + rTs) * (rK * rU - rPV);
END_IF;
END_FUNCTION_BLOCK

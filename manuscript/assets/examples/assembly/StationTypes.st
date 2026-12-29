TYPE E_StationState : (
    WaitPart := 0, Clamp, Dwell, Assemble, Release, Done, Fault
); END_TYPE

TYPE ST_Recipe :
STRUCT
    rClampPressure_MPa : REAL := 0.45;
    tClampDwell : TIME := T#800MS;
    tAssemble : TIME := T#1S500MS;
    udiTargetQty : UDINT := 100;
END_STRUCT
END_TYPE

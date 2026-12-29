PROGRAM PRG_AssemblyDemo
VAR
    // Simulation inputs: bind them to verified I/O only in the target project.
    xAutoSel, xManualSel, xDI_EStopNC, xDI_SafetyRelayOk : BOOL;
    xDI_DoorA, xDI_DoorB, xDI_PartA, xDI_PartB : BOOL;
    xDI_ClosedA, xDI_OpenA, xDI_ClosedB, xDI_OpenB : BOOL;
    xDI_Reset, xStop, g_xCycleStartA, g_xCycleStartB : BOOL;
    g_xAutoMode, g_xManualMode, xEstopOk, xSafeToRun : BOOL;
    xDO_ClampA, xDO_ClampB, xDO_Beacon, xDO_MainContactor : BOOL;
    g_wAlarmWord : WORD;
    stRecipe : ST_Recipe;
    fbStationA, fbStationB : FB_Station;
    fbAlarm : FB_AlarmSummary;
END_VAR

g_xAutoMode := xAutoSel AND NOT xManualSel;
g_xManualMode := xManualSel AND NOT xAutoSel;
xEstopOk := xDI_EStopNC AND xDI_SafetyRelayOk;
xSafeToRun := xEstopOk AND (g_xAutoMode OR g_xManualMode);

// Every child runs every call, including when disabled or faulted.
// This skeleton demonstrates AUTO; manual jog requires its own interlocked path.
fbStationA(xEnable := xSafeToRun AND xDI_DoorA, xPartInPlace := xDI_PartA,
    xStartCmd := g_xCycleStartA AND g_xAutoMode, xStop := xStop OR fbStationB.xFault,
    xReset := xDI_Reset, xFbClosed := xDI_ClosedA, xFbOpen := xDI_OpenA,
    stCfg := stRecipe);
fbStationB(xEnable := xSafeToRun AND xDI_DoorB, xPartInPlace := xDI_PartB,
    xStartCmd := g_xCycleStartB AND g_xAutoMode, xStop := xStop OR fbStationA.xFault,
    xReset := xDI_Reset, xFbClosed := xDI_ClosedB, xFbOpen := xDI_OpenB,
    stCfg := stRecipe);
fbAlarm(xFaultA := fbStationA.xFault, xFaultB := fbStationB.xFault,
    xEstopOk := xEstopOk);
g_wAlarmWord := fbAlarm.wAlarm;
// A peer fault requests an ordinary stop. It does not gate execution/reset.
// Final masking reacts this call; the peer consumes stop no later than next call.
xDO_ClampA := fbStationA.xClampCmd AND xEstopOk AND NOT fbAlarm.xBlockRun;
xDO_ClampB := fbStationB.xClampCmd AND xEstopOk AND NOT fbAlarm.xBlockRun;
xDO_Beacon := fbAlarm.xBeacon;
xDO_MainContactor := xSafeToRun AND NOT fbAlarm.xBlockRun;
END_PROGRAM

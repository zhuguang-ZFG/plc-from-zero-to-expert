FUNCTION_BLOCK FB_AlarmSummary
VAR_INPUT
    xFaultA, xFaultB, xEstopOk : BOOL;
END_VAR
VAR_OUTPUT
    wAlarm : WORD;
    xBlockRun, xBeacon : BOOL;
END_VAR

// Current status, rebuilt each call. Historical alarms belong in a separate log.
wAlarm := 0;
IF xFaultA THEN wAlarm := wAlarm OR 16#0001; END_IF;
IF xFaultB THEN wAlarm := wAlarm OR 16#0002; END_IF;
IF NOT xEstopOk THEN wAlarm := wAlarm OR 16#0004; END_IF;
xBlockRun := wAlarm <> 0;
xBeacon := xBlockRun;
END_FUNCTION_BLOCK

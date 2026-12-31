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

// N10 每次扫描都调用两个定时器，连续遮挡或透光 20 ms 才确认。
tonBlocked(IN := xPhotoBlocked, PT := T#20MS);
tonClear(IN := NOT xPhotoBlocked, PT := T#20MS);
xConfirmed := tonBlocked.Q;
xClear := tonClear.Q;

// N20 只检测确认后的遮挡上升沿。中途打开使能不会凭空增加一次到件。
rtBlocked(CLK := xConfirmed);

// N30 复位先撤销计件许可，稳定透光后才允许接收下一件。
IF xResetEvent THEN
    xArmed := FALSE;
ELSIF xClear THEN
    xArmed := TRUE;
END_IF;

// N40 只有已准备好、允许计件且没有复位时，才接收这次到件。
xCountEvent := rtBlocked.Q AND xArmed AND xEnable AND NOT xResetEvent;

// N50 无论是否接收，都消耗本次许可，防止同一件重复计数。
IF rtBlocked.Q THEN
    xArmed := FALSE;
END_IF;

// N60 复位优先。计数达到 2 后封顶，观察满批信号。
IF xResetEvent THEN
    iCount := 0;
ELSIF xCountEvent AND (iCount < 2) THEN
    iCount := iCount + 1;
END_IF;
xBatchFull := iCount >= 2;
END_FUNCTION_BLOCK

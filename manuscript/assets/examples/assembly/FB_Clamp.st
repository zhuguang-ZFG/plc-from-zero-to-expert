FUNCTION_BLOCK FB_Clamp
VAR_INPUT
    xCmd, xFbClosed, xFbOpen : BOOL;
    tTimeout : TIME := T#1S;
END_VAR
VAR_OUTPUT
    xOut, xFault, xClosed, xOpen : BOOL;
END_VAR
VAR
    xChanged, xPreviousCmd : BOOL;
    tonMove : TON;
END_VAR

// Call in every state. A direction change starts a new timeout window.
xChanged := xCmd <> xPreviousCmd;
tonMove(IN := NOT xChanged AND ((xCmd AND NOT xFbClosed)
    OR (NOT xCmd AND NOT xFbOpen)), PT := tTimeout);
xFault := tonMove.Q OR (xFbClosed AND xFbOpen);
xOut := xCmd AND NOT xFault;
xClosed := xFbClosed AND NOT xFbOpen;
xOpen := xFbOpen AND NOT xFbClosed;
xPreviousCmd := xCmd;
END_FUNCTION_BLOCK

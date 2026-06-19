INCLUDE Irvine32.inc

STD_INPUT_HANDLE  EQU -10
STD_OUTPUT_HANDLE EQU -11

.data
    hStdin          DWORD ?
    hStdout         DWORD ?
    bytesIO         DWORD ?
    oneChar         BYTE ?

    cmdBuf          BYTE 256 DUP(0)
    passwordBuf     BYTE 129 DUP(0)
    newlineChars    BYTE 13, 10, 0

    poolUpper       BYTE "ABCDEFGHIJKLMNOPQRSTUVWXYZ", 0
    poolLower       BYTE "abcdefghijklmnopqrstuvwxyz", 0
    poolDigits      BYTE "0123456789", 0
    poolSymbols     BYTE "!@#$%^&*", 0

    combinedPool    BYTE 256 DUP(0)
    poolSize        DWORD 0

    genLength       DWORD 0
    genUpper        DWORD 0
    genLower        DWORD 0
    genDigits       DWORD 0
    genSymbols      DWORD 0

    respReady       BYTE "OK READY", 0
    respBye         BYTE "OK BYE", 0
    respErr         BYTE "ERR INVALID", 0
    respErrPool     BYTE "ERR NO_CHARSET", 0
    okPrefix        BYTE "OK ", 0

    pingCmd         BYTE "PING", 0
    exitCmd         BYTE "EXIT", 0
    genCmd          BYTE "GEN", 0

.code
main PROC
    INVOKE GetStdHandle, STD_INPUT_HANDLE
    mov hStdin, eax
    INVOKE GetStdHandle, STD_OUTPUT_HANDLE
    mov hStdout, eax

    call Randomize

MainLoop:
    mov edx, OFFSET cmdBuf
    mov ecx, SIZEOF cmdBuf
    call ReadLine

    cmp eax, 0
    je ExitOnEof

    mov esi, OFFSET cmdBuf
    call TrimLine

    mov esi, OFFSET cmdBuf
    mov edi, OFFSET pingCmd
    call StrEqual
    cmp eax, 1
    je DoPing

    mov esi, OFFSET cmdBuf
    mov edi, OFFSET exitCmd
    call StrEqual
    cmp eax, 1
    je DoExit

    mov esi, OFFSET cmdBuf
    mov edi, OFFSET genCmd
    call StrStartsWith
    cmp eax, 1
    je DoGen

    mov edx, OFFSET respErr
    call WriteResponse
    jmp MainLoop

DoPing:
    mov edx, OFFSET respReady
    call WriteResponse
    jmp MainLoop

DoExit:
    mov edx, OFFSET respBye
    call WriteResponse
    jmp ExitProcessNow

ExitOnEof:
    Invoke ExitProcess, 0

ExitProcessNow:
    Invoke ExitProcess, 0

DoGen:
    mov esi, OFFSET cmdBuf
    add esi, 3
    call SkipSpaces

    call ParseInt
    mov genLength, eax

    call SkipSpaces
    call ParseInt
    mov genUpper, eax

    call SkipSpaces
    call ParseInt
    mov genLower, eax

    call SkipSpaces
    call ParseInt
    mov genDigits, eax

    call SkipSpaces
    call ParseInt
    mov genSymbols, eax

    call BuildPool
    cmp eax, 0
    je GenNoPool

    call GeneratePassword

    mov edx, OFFSET okPrefix
    call WriteStr
    mov edx, OFFSET passwordBuf
    call WriteStr
    mov edx, OFFSET newlineChars
    call WriteStr
    jmp MainLoop

GenNoPool:
    mov edx, OFFSET respErrPool
    call WriteResponse
    jmp MainLoop

main ENDP

ReadLine PROC
    push ebx
    push ecx
    push edx
    push edi
    push esi
    mov edi, edx
    mov esi, ecx
    xor ebx, ebx

RLoop:
    cmp ebx, esi
    jge RLDone
    INVOKE ReadFile, hStdin, ADDR oneChar, 1, ADDR bytesIO, 0
    cmp bytesIO, 0
    je RLEof
    mov al, oneChar
    cmp al, 10
    je RLDone
    cmp al, 13
    je RLDone
    mov [edi + ebx], al
    inc ebx
    jmp RLoop

RLDone:
    mov BYTE PTR [edi + ebx], 0
    mov eax, ebx
    jmp RLExit
RLEof:
    mov BYTE PTR [edi + ebx], 0
    mov eax, ebx
RLExit:
    pop esi
    pop edi
    pop edx
    pop ecx
    pop ebx
    ret
ReadLine ENDP

WriteStr PROC
    push esi
    push ecx
    mov esi, edx
    xor ecx, ecx
WLen:
    cmp BYTE PTR [esi + ecx], 0
    je WDo
    inc ecx
    jmp WLen
WDo:
    INVOKE WriteFile, hStdout, edx, ecx, ADDR bytesIO, 0
    pop ecx
    pop esi
    ret
WriteStr ENDP

WriteResponse PROC
    call WriteStr
    mov edx, OFFSET newlineChars
    call WriteStr
    ret
WriteResponse ENDP

TrimLine PROC
TrimFindEnd:
    mov al, [esi]
    cmp al, 0
    je TrimDone
    cmp al, 13
    je TrimSetZero
    cmp al, 10
    je TrimSetZero
    inc esi
    jmp TrimFindEnd
TrimSetZero:
    mov BYTE PTR [esi], 0
TrimDone:
    ret
TrimLine ENDP

StrEqual PROC
    push ebx
SELoop:
    mov al, [esi]
    mov bl, [edi]
    cmp al, bl
    jne SENotEqual
    cmp al, 0
    je SEEqual
    inc esi
    inc edi
    jmp SELoop
SEEqual:
    mov eax, 1
    jmp SEDone
SENotEqual:
    mov eax, 0
SEDone:
    pop ebx
    ret
StrEqual ENDP

StrStartsWith PROC
    push ebx
SSLoop:
    mov al, [edi]
    cmp al, 0
    je SSEqual
    mov bl, [esi]
    cmp al, bl
    jne SSNotEqual
    inc esi
    inc edi
    jmp SSLoop
SSEqual:
    mov eax, 1
    jmp SSDone
SSNotEqual:
    mov eax, 0
SSDone:
    pop ebx
    ret
StrStartsWith ENDP

SkipSpaces PROC
SSpLoop:
    mov al, [esi]
    cmp al, 0
    je SSpDone
    cmp al, ' '
    jne SSpDone
    inc esi
    jmp SSpLoop
SSpDone:
    ret
SkipSpaces ENDP

ParseInt PROC
    xor eax, eax
PILoop:
    mov cl, [esi]
    cmp cl, 0
    je PIDone
    cmp cl, ' '
    je PIDone
    cmp cl, '0'
    jl PIDone
    cmp cl, '9'
    jg PIDone
    sub cl, '0'
    movzx ecx, cl
    imul eax, eax, 10
    add eax, ecx
    inc esi
    jmp PILoop
PIDone:
    ret
ParseInt ENDP

BuildPool PROC
    mov poolSize, 0
    mov BYTE PTR combinedPool, 0

    cmp genUpper, 0
    je BPCheckLower
    mov esi, OFFSET poolUpper
    call AppendPool

BPCheckLower:
    cmp genLower, 0
    je BPCheckDigits
    mov esi, OFFSET poolLower
    call AppendPool

BPCheckDigits:
    cmp genDigits, 0
    je BPCheckSymbols
    mov esi, OFFSET poolDigits
    call AppendPool

BPCheckSymbols:
    cmp genSymbols, 0
    je BPDone
    mov esi, OFFSET poolSymbols
    call AppendPool

BPDone:
    mov eax, poolSize
    ret
BuildPool ENDP

AppendPool PROC
    push ebx
    mov ebx, poolSize
APLoop:
    mov al, [esi]
    cmp al, 0
    je APDone
    mov combinedPool[ebx], al
    inc ebx
    inc esi
    jmp APLoop
APDone:
    mov poolSize, ebx
    mov BYTE PTR combinedPool[ebx], 0
    pop ebx
    ret
AppendPool ENDP

GeneratePassword PROC
    push ebx
    push ecx
    push edx
    push esi
    push edi

    mov ecx, genLength
    mov edi, OFFSET passwordBuf
    xor esi, esi

GPLoop:
    cmp esi, ecx
    jge GPDone

    mov eax, poolSize
    call RandomRange

    mov edx, eax
    mov al, combinedPool[edx]
    mov [edi], al
    inc edi
    inc esi
    jmp GPLoop

GPDone:
    mov BYTE PTR [edi], 0

    pop edi
    pop esi
    pop edx
    pop ecx
    pop ebx
    ret
GeneratePassword ENDP

END main

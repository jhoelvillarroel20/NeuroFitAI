; =====================================================================
; NeuroFit AI :: motor de clasificación en ensamblador x86-64 (NASM, Linux)
;
; Implementa la inferencia de una regresión logística multinomial (softmax):
;     z_i      = (x_i - mu_i) / sigma_i              estandarización (10 valores)
;     l_k      = b_k + sum_i W[k][i] * z_i           3 puntajes (uno por nivel)
;     p_k      = exp(l_k - max l) / sum exp(...)     softmax estable
;     indice   = 100 * (0.5 * p_1 + p_2)             índice de fatiga 0-100
;
; void nf_clasificar(const double *x,      rdi  10 métricas
;                    const double *mu,     rsi  10 medias del entrenamiento
;                    const double *sigma,  rdx  10 desviaciones
;                    const double *W,      rcx  3x10 pesos (por filas)
;                    const double *b,      r8   3 sesgos
;                    double *salida);      r9   4 doubles: p0, p1, p2, indice
;
; Convención System V AMD64. Aritmética con SSE2; la exponencial usa la FPU x87
; (e^x = 2^(x*log2 e), con F2XM1 + FSCALE) porque x86-64 no tiene instrucción exp.
; =====================================================================
default rel

global nf_clasificar:function

section .rodata
    medio   dq 0.5
    cien    dq 100.0

section .text

; st0 = x  ->  st0 = e^x
%macro EXP_X87 0
    fldl2e                  ; st0 = log2(e), st1 = x
    fmulp st1, st0          ; st0 = y = x * log2(e)
    fld st0                 ; st0 = y, st1 = y
    frndint                 ; st0 = n = redondeo(y), st1 = y
    fsub st1, st0           ; st1 = y - n  (fracción en [-0.5, 0.5])
    fxch st1                ; st0 = fracción, st1 = n
    f2xm1                   ; st0 = 2^fracción - 1
    fld1
    faddp st1, st0          ; st0 = 2^fracción, st1 = n
    fscale                  ; st0 = 2^fracción * 2^n = e^x
    fstp st1                ; descarta n
%endmacro

nf_clasificar:
    push rbx
    sub  rsp, 128           ; [0..80) z  |  [80..104) puntajes  |  [112] temporal

    ; ---- 1) estandarizar: z[i] = (x[i] - mu[i]) / sigma[i]
    xor  eax, eax
.estandarizar:
    movsd xmm0, [rdi + rax*8]
    subsd xmm0, [rsi + rax*8]
    divsd xmm0, [rdx + rax*8]
    movsd [rsp + rax*8], xmm0
    inc  rax
    cmp  rax, 10
    jb   .estandarizar

    ; ---- 2) puntajes: l[k] = b[k] + producto punto de la fila k de W con z
    xor  ebx, ebx           ; k = 0..2
.clase:
    movsd xmm0, [r8 + rbx*8]
    lea  r10, [rbx + rbx*4]
    add  r10, r10           ; r10 = 10*k
    xor  eax, eax
.producto_punto:
    lea  r11, [r10 + rax]
    movsd xmm1, [rcx + r11*8]
    mulsd xmm1, [rsp + rax*8]
    addsd xmm0, xmm1
    inc  rax
    cmp  rax, 10
    jb   .producto_punto
    movsd [rsp + 80 + rbx*8], xmm0
    inc  rbx
    cmp  rbx, 3
    jb   .clase

    ; ---- 3) máximo de los puntajes (softmax estable)
    movsd xmm2, [rsp + 80]
    maxsd xmm2, [rsp + 88]
    maxsd xmm2, [rsp + 96]

    ; ---- 4) e^(l[k] - max) y suma
    xorpd xmm3, xmm3
    xor  ebx, ebx
.exponencial:
    movsd xmm0, [rsp + 80 + rbx*8]
    subsd xmm0, xmm2
    movsd [rsp + 112], xmm0
    fld  qword [rsp + 112]
    EXP_X87
    fstp qword [rsp + 112]
    movsd xmm0, [rsp + 112]
    movsd [rsp + 80 + rbx*8], xmm0
    addsd xmm3, xmm0
    inc  rbx
    cmp  rbx, 3
    jb   .exponencial

    ; ---- 5) probabilidades = e^(...) / suma
    xor  ebx, ebx
.normalizar:
    movsd xmm0, [rsp + 80 + rbx*8]
    divsd xmm0, xmm3
    movsd [r9 + rbx*8], xmm0
    inc  rbx
    cmp  rbx, 3
    jb   .normalizar

    ; ---- 6) índice = 100 * (0.5*p1 + p2)
    movsd xmm0, [r9 + 8]
    mulsd xmm0, [medio]
    addsd xmm0, [r9 + 16]
    mulsd xmm0, [cien]
    movsd [r9 + 24], xmm0

    add  rsp, 128
    pop  rbx
    ret

section .note.GNU-stack noalloc noexec nowrite progbits

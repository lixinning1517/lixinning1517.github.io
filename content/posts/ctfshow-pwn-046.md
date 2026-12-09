---
title: "CTFshow PWN 入门 pwn_046（64位原理复盘：长度受限下的 RDX 复用、字节流读取与栈对齐验证）"
date: "2026-12-09"
category: "Pwn"
platform: "CTFshow"
tags: ["Pwn", "ret2libc", "64位", "ROP", "栈对齐", "复盘"]
summary: "结合 pwn_046 复盘：当 read 上限仅 200 字节（剩余 80 字节）放不下 128 字节的 ret2csu 链时，为何可以复用上一次 read() 遗留在 RDX 的值，以及字节流读取、GDB 栈对齐末位检查的原理。"
attachments:
  - file: "files/pwn"
    title: "题目附件 pwn"
    note: "ELF 可执行文件"
  - file: "files/exp.py"
    title: "EXP 脚本"
    note: "pwntools 解题脚本"
---

## 题目信息

- **题目名称**：`pwn_046`
- **题目来源**：CTFshow — PWN — 入门（`03_栈溢出`）
- **核心看点**：64 位 `No PIE` + `NX enabled`，`read()` 上限仅 `0xC8`（200）字节且找不到 `pop rdx` gadget；重点梳理**空间受限下如何利用寄存器残留状态、字节流分片读取以及栈对齐验证**。

使用 `checksec pwn` 查看程序架构与保护机制：

![checksec 检查结果](/assets/posts/ctfshow-pwn-046/checksec.png)

- `Arch: amd64-64-little`：64 位小端序 ELF 可执行文件（System V ABI 前三个参数分别由 `RDI`、`RSI`、`RDX` 传递）。
- `Stack: No canary found` / `PIE: No PIE (0x400000)` / `NX: NX enabled` / `Stripped: No`。

## 程序结构与可用 Gadgets

在 IDA 中查看 `main()` 与 `ctfshow()` 的反编译伪代码：

![main 函数反编译伪代码](/assets/posts/ctfshow-pwn-046/main-ida.png)

![ctfshow 函数反编译伪代码](/assets/posts/ctfshow-pwn-046/ctfshow-ida.png)

- `buf` 位于 `[rbp-70h]`（`0x70 = 112` 字节），加上 64 位 Saved RBP（8 字节），到返回地址偏移为 `offset = 120` 字节；
- `read(0, buf, 0xC8u)` 最多只读入 `200` 字节，因此扣除 `120` 字节填充后，**留给后续控制流数据的可用空间只有 `200 - 120 = 80` 字节（10 个 64 位字长）**。

使用 `ROPgadget` 查找寄存器控制指令：

![ROPgadget 查找 rdi / rsi / rdx](/assets/posts/ctfshow-pwn-046/ropgadget.jpg)

- 可找到 `0x400803 : pop rdi ; ret` 与 `0x400801 : pop rsi ; pop r15 ; ret`；
- 找不到直接控制 `RDX` 的 `pop rdx ; ret`。

## 核心复盘与原理解析

### 1. 为什么完整的 `__libc_csu_init`（ret2csu）链路塞不进去？

在 64 位常规编译的二进制中，`__libc_csu_init` 通常带有可用于同时设置 `rdi`、`rsi`、`rdx` 的万能指令序列，但标准三参数链路在结构上至少需要 **16 个 64 位槽位（128 字节）**：

```text
1 个 csu_pop 地址
6 个寄存器值 (rbx, rbp, r12, r13, r14, r15)
1 个 csu_call 地址
7 个后续栈清理占位 (add rsp, 8 + 6 次 pop) + 1 个最终返回地址
```

加上前面的 `120` 字节填充，总长度至少达到 `120 + 128 = 248` 字节，远远超过 `read()` 的 `200` 字节上限。超出部分会被直接截断，导致后续跳转落入未初始化的栈垃圾值而崩溃。

### 2. 为什么不设置 `RDX` 也能输出：`read()` 遗留的寄存器状态

观察 `ctfshow()` 调用 `read(0, buf, 0xC8)` 时的汇编逻辑：

```asm
lea rax, [rbp-0x70]
mov edx, 0xc8        ; rdx = 0xc8 (200) ← read() 的第 3 个参数 count
mov rsi, rax
mov edi, 0
call read@plt        ; read(0, buf, 200)
leave
ret
```

- 在 Linux x86-64 下，glibc 对 `read()` 的封装非常薄，直接将 `rdi` / `rsi` / `rdx` 传入 `syscall`；
- 系统调用完成后，返回值通过 `rax` 返回（表示实际读取的字节数），内核与封装函数**不会主动清零或改写参数寄存器 `rdx`**；
- 因此在 `ctfshow()` 执行 `leave; ret` 时，`rdx` 里依然保留着 `0xC8`（200）。

这意味着后续只要设置好 `rdi = 1`（标准输出）与 `rsi = puts_got`（目标地址），直接进入 `write@plt` 就等价于执行 `write(1, puts_got, 200)`——只用很少的栈空间（完全在 80 字节预算内）就完成了目标内存读取。

### 3. `count = 200` 多输出了字节，为什么 `recvn(6)` 不会出错？

`write(1, puts_got, 200)` 会从 `puts_got` 开始连续输出 200 字节，在输出流中的排列顺序如下：

```text
偏移:  0  1  2  3  4  5 |  6  7 |  8  9 10 ... 199
内容: [  6 字节有效地址  ] [00 00] [ 相邻 GOT 表项等后续内存 ]
```

1. **多出来的字节排在后面**：`count` 只决定一共往外写多少字节，不会改变起始位置和前 8 字节的顺序；
2. **`recvn(6)` 按需截取**：`recvn(6)` 在凑够前 6 个字节后立即返回（64 位用户态地址高 2 字节通常为 `0x0000`，补齐为 8 字节即可还原 64 位指针）；剩余的 194 字节留在管道接收缓冲区中，不会影响后续 `sendlineafter(b"O.o?\n", ...)` 再次同步到下一次提示符。

### 4. 为什么这里不需要额外加 `ret` 做栈对齐？

64 位 glibc 的 `system()` 内部执行 `movaps` 等 SSE 指令时，要求**进入 `system` 时 `$rsp` 末尾十六进制位为 `8`**（即调用前 16 字节对齐、`call` 或 `ret` 跳转进入函数后 `$rsp % 16 == 8`）。

- 判断是否需要补 `ret` 最直接的方法是在 GDB 中给 `system` 入口下断点，运行到断点后执行 `p/x $rsp`；
- 本题实测到达 `system` 入口时 `$rsp = 0x7ffd4f673118`，末位已经是 `8`，天然满足对齐要求；
- 若遇到末位是 `0`（例如某些链长度奇偶性不同导致触发 `SIGSEGV`），只需在跳转 `system` 前增加或减少一个单独的 `ret` gadget（如 `0x4004fe`），使 `$rsp` 移动 8 字节让末位翻回 `8` 即可。

### 5. 为何无需手动写入 `"/bin/sh"`？

虽然题目自身没有内置 `"/bin/sh"` 字符串，但 `libc.so.6` 自身的 `.rodata` 只读数据段中原本就包含以 `'\0'` 结尾的 `"/bin/sh"`（供 `system()`、`popen()` 等库函数内部使用）。确定 `libc` 运行时基址后，直接加上该字符串在 `libc.so.6` 中的相对偏移即可复用（只有在极少数裁剪版 libc 连该字符串都不存在时，才需要通过 `read(0, bss, 8)` 手动写入 `.bss`）。

![本地验证结果](/assets/posts/ctfshow-pwn-046/exp-run.png)

## 复盘总结

- **空间预算意识**：计算 `read` 上限与偏移差值（`200 - 120 = 80` 字节）能第一时间排除 128 字节的 `ret2csu` 方案，避免无效排错；
- **寄存器与流状态思维**：利用前序系统调用留在 `rdx` 的 `count` 参数、理解 `recvn(6)` 与缓冲区的关系，以及用 GDB 观察 `$rsp` 末位（`8` vs `0`）判断栈对齐，是 64 位二进制调试中非常实用的核心技巧。

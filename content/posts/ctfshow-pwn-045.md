---
title: "CTFshow PWN 入门 pwn_045（原理笔记：write 输出机制、GOT 与 libc 符号定位）"
date: "2026-12-08"
category: "Pwn"
platform: "CTFshow"
tags: ["Pwn", "ret2libc", "32位", "GOT", "原理笔记"]
summary: "结合 pwn_045 程序结构，系统梳理动态链接中 PLT/GOT 延迟绑定、write 与 puts 输出行为差异、以及标准库 libc 中自带字符串的定位原理。"
attachments:
  - file: "files/pwn045.zip"
    title: "题目二进制附件（ELF 32-bit）"
    note: "解压后为可执行文件 pwn"
  - file: "files/exp.py"
    title: "ret2libc 解题脚本"
    note: "支持在线展开预览"
---

## 题目信息

- **题目名称**：`pwn_045`
- **题目来源**：CTFshow — PWN — 入门（`03_栈溢出`）
- **题目提示**：`You can use write func to leak addr !`
- **本篇重点**：梳理本题涉及的底层原理——当目标程序自身未链接 `system` 且未内置 `/bin/sh` 时，动态链接库 `libc.so` 的加载与符号定位机制，以及 `write()` 相比 `puts()` 的输出特性差异。

使用 `checksec pwn` 查看程序架构与保护机制：

![checksec 检查结果](/assets/posts/ctfshow-pwn-045/checksec.jpg)

- `Arch: i386-32-little`：32 位小端序 ELF 可执行文件（cdecl 栈传参，指针占 4 字节）。
- `RELRO: Partial RELRO` / `PIE: No PIE (0x8048000)`：程序自身代码段、PLT 与 GOT 地址固定，但动态链接库 `libc.so.6` 在系统开启 ASLR 后加载基址会随机变化。
- `NX: NX enabled`：栈不可执行。
- `Stripped: No`：保留符号表。

## 程序结构观察

在 IDA 中查看 `main()`、`logo()` 与 `ctfshow()` 的反编译伪代码：

![main 函数反编译伪代码](/assets/posts/ctfshow-pwn-045/main-ida.png)

![logo 函数反编译伪代码](/assets/posts/ctfshow-pwn-045/logo-ida.png)

![ctfshow 函数反编译伪代码](/assets/posts/ctfshow-pwn-045/ctfshow-ida.png)

从伪代码可以观察到几个关键事实：
1. `main()` 先调用 `init()`、`logo()` 和 `puts("O.o?")`，再进入 `ctfshow()`，最后调用 `write()` 输出提示字符串。
2. 程序本身没有链接 `system`，也没有内置 `"/bin/sh"` 或 `"sh"` 字面量；但程序调用了 `puts`、`read`、`write` 等来自 `libc.so.6` 的动态库函数。
3. 因为 `puts()` 在进入 `ctfshow()` 之前已经被 `logo()` 和 `main()` 实际执行过，所以 `puts` 在 GOT 表中对应的表项已经由动态链接器完成了真实地址解析。

## 核心原理解析

### 1. 为什么需要通过 GOT 表确定 `libc` 加载基址？

在 Linux 动态链接（Dynamic Linking）机制下：

- 可执行文件在编译时并不知道共享库 `libc.so.6` 运行时会被映射到虚拟内存的哪个基址（ASLR 会随机化共享库映射地址）。
- **PLT（Procedure Linkage Table）** 位于程序自身代码段，负责首次调用时触发动态链接器解析真实地址；
- **GOT（Global Offset Table）** 位于数据段，用于缓存解析完成后的外部函数真实虚拟地址。
- 同一个 `libc.so.6` 文件内部，所有函数和只读数据的**相对偏移（Offset）是编译时固定的**。因此，只要知道某个已解析库函数（如 `puts`）在当前进程中的运行时地址，减去它在 `libc.so.6` 文件中的符号偏移，就能得到本次运行中 `libc` 的加载基址：
  - `libc_base = runtime_addr(func) - offset_in_libc(func)`
  - 进而任意其他库函数或常量的运行时地址都满足：`runtime_addr(target) = libc_base + offset_in_libc(target)`。

### 2. 为什么优先使用 `write(1, addr, 4)` 而不是 `puts(addr)` 读取地址？

这是 C 标准库字符串函数与 POSIX 底层系统调用的本质差异：

1. **终止条件不同（是否怕 `\x00` 截断）**：
   - `puts(const char *s)` 把参数视为以空字节 `'\0'`（`0x00`）结尾的 C 字符串，一旦遇到 `0x00` 就会立刻停止输出并补一个换行符 `\n`。
   - 而在 32 位进程内存地址中，某些字节恰好为 `0x00` 非常常见（例如 `0xf7xxxx00`）。如果最低字节或中间字节是 `0x00`，`puts()` 会提前截断，导致读出的地址不完整。
   - `write(int fd, const void *buf, size_t count)` 则按**精确字节数 `count`** 原样输出内存数据，完全不关心其中是否包含 `0x00`，对读取 32 位（4 字节）原始二进制地址更加稳定可靠。
2. **参数完整性与栈布局（`fd`、`buf`、`count`）**：
   - `write()` 原型要求传入 3 个参数：
     - `fd = 1`：标准输出（`stdout`），决定字节流能否正确返回给终端/标准输出管道（`fd = 0` 是标准输入 `stdin`，`fd = 2` 是标准错误 `stderr`）；
     - `buf`：要读取的内存起始地址（例如已解析的 GOT 表项地址）；
     - `count = 4`：32 位指针恰好占 4 字节，指定 `count = 4` 可以不多不少正好读出一个完整的 32 位地址。
   - 如果少传了参数，在 32 位 cdecl 栈传参下，`write()` 会把栈上原本残留的无关数据误当作 `fd`、`buf` 或 `count`，从而读出错误区域的内存内容（例如读到 ASCII 空格字节 `0x20202020`，往往就是错位读到了横幅字符串里的空白填充）。

### 3. 为什么不需要自己向内存写入 `"/bin/sh"`？

很多初学者容易以为 `"/bin/sh"` 必须存在于目标 `pwn` 二进制里，或者必须手动写进 `.bss` 段；实际上：

- `"/bin/sh"` 本来就存在于 **`libc.so.6` 自身的 `.rodata` 只读数据段**中。
- 原因是 `libc` 内部的 `system()`、`popen()` 等与 Shell 交互的标准库函数本身就需要调用 `/bin/sh -c ...`，因此几乎所有标准 Linux `libc` 镜像都天然内置了这个以 `\x00` 结尾的字符串常量。
- 既然进程已经将整个 `libc.so.6` 映射到地址空间中，在确定 `libc_base` 之后，直接根据 `"/bin/sh"` 在 `libc.so.6` 中的静态偏移即可计算出它在当前进程内存中的虚拟地址——**全程不需要向 `.bss` 或栈上写入任何额外字节，属于直接复用共享库中的只读常量**。

## 复盘

- **知识脉络串联**：
  - 前几题（`pwn_036`～`pwn_044`）都在程序自身（`.text` / `.plt` / `.rodata` / `.bss`）中寻找函数与字符串；
  - 从 `pwn_045` 开始进入动态链接库视角：理解 **PLT/GOT 解析机制**、**ASLR 下库内相对偏移不变**、**`write` 按长度输出 vs `puts` 遇 `\0` 截断**，以及 **`libc` `.rodata` 自带常量复用**，是后续学习 Linux 二进制与动态链接调试的重要基础。

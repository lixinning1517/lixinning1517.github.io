---
title: "CTFshow PWN 入门 pwn_047（32位原理笔记：%p 十六进制文本地址解析与单轮定位）"
date: "2026-12-11"
category: "Pwn"
platform: "CTFshow"
tags: ["Pwn", "ret2libc", "32位", "地址解析", "原理笔记"]
summary: "程序启动时直接通过 printf(\"%p\") 打印 puts 等库函数真实地址与 .data 段字符串地址；重点对比 ASCII 十六进制文本解析 int(..., 16) 与原始字节解包 u32() 的区别。"
attachments:
  - file: "files/pwn"
    title: "题目附件 pwn"
    note: "ELF 32-bit 可执行文件"
  - file: "files/exp.py"
    title: "EXP 脚本"
    note: "pwntools 解题脚本"
---

## 题目信息

- **题目名称**：`pwn_047`
- **题目来源**：CTFshow — PWN — 入门（`03_栈溢出`）
- **核心特点**：程序在启动阶段主动通过 `printf("%p\n", ...)` 打印出 `puts`、`fflush`、`read`、`write` 在 `libc` 中的真实运行时地址，以及 `.data` 段全局变量 `useful` 的地址。

使用 `checksec pwn` 查看程序架构与保护机制：

![checksec 检查结果](/assets/posts/ctfshow-pwn-047/checksec.jpg)

- `Arch: i386-32-little`：32 位小端序 ELF 可执行文件（cdecl 栈传参）。
- `Stack: No canary found` / `NX: NX enabled` / `PIE: No PIE (0x8048000)` / `Stripped: No`。

## 程序结构观察

在 IDA 中查看 `main()`、`.data` 段全局变量 `useful` 以及 `ctfshow()` 的伪代码：

![main 函数反编译伪代码](/assets/posts/ctfshow-pwn-047/main-ida.png)

![.data 段中的 useful 字符串常量](/assets/posts/ctfshow-pwn-047/data-useful.png)

![ctfshow 函数反编译伪代码](/assets/posts/ctfshow-pwn-047/ctfshow-ida.png)

1. **`main()` 主动打印多组地址**：
   - `printf("puts: %p\n", &puts)` 等语句直接把 `puts`、`fflush`、`read`、`write` 在当前进程中的运行时地址格式化成 `0x...` 文本打印出来；
   - `printf("gift: %p\n", useful)` 打印出 `.data:0804B028` 处的全局变量地址，跟进可以看到 `useful` 本身就是以 `\0` 结尾的 `'/bin/sh', 0`（由于未开启 PIE，地址固定为 `0x0804B028`）。
2. **`ctfshow()` 栈帧结构**：
   - 局部字符数组 `char s[152]` 位于 `[ebp-9Ch]`（`0x9C = 156` 字节），加上 32 位 Saved EBP（`4` 字节），距离返回地址的总长度为 `156 + 4 = 160` 字节。
   - 因为程序在进入 `ctfshow()` 之前就已经给出了 `puts` 的真实地址，无需像 `pwn_045` 那样先跳回 `main` 做两轮交互，单轮即可完成地址计算。

## 核心原理解析：为什么用 `int(p.recvline().strip(), 16)` 而不是 `u32()`？

对比 `pwn_045` 与 `pwn_047`，最容易混淆的细节就是**“收到的到底是一串 ASCII 文本，还是 4 个原始内存字节”**：

### 1. 两种输出格式的数据形态对比

| 场景 | 程序输出方式 | 管道里收到的原始字节（以 `0xf7dc9120` 为例） | 字节长度 | Python 解析方法 |
|---|---|---|---:|---|
| `pwn_045` | `write(1, got, 4)` | `b'\x20\x91\xdc\xf7'`（小端序原始机器字节） | 4 字节 | `u32(p.recv(4))` |
| `pwn_047` | `printf("puts: %p\n", ...)` | `b'0xf7dc9120\n'`（可读的 ASCII 十六进制字符） | 11 字节 | `int(p.recvline().strip(), 16)` |

如果对 `printf("%p")` 打印出来的文本误用 `u32(p.recv(4))`，解出来的其实是前 4 个字符 `'0'`、`'x'`、`'f'`、`'7'` 对应的 ASCII 码（`0x37667830`），根本不是真实内存地址。

### 2. 文本地址解析三步拆解

```python
p.recvuntil(b"puts: ")
puts_addr = int(p.recvline().strip(), 16)
```

1. **`p.recvuntil(b"puts: ")`**：持续接收并消费缓冲区数据，直到匹配完字符串 `"puts: "` 为止，使后续读取位置恰好对齐在 `0x...` 的开头；
2. **`p.recvline().strip()`**：读取从 `0x` 开始直到行末 `\n` 的整行文本（如 `b"0xf7dc9120\n"`），并通过 `.strip()` 剥离末尾换行符 `\n`（或 `\r\n`）及多余空白；
3. **`int(..., 16)`**：将干净的十六进制 ASCII 字节串按 16 进制转换为 Python 整数（`int(x, 16)` 原生支持带 `0x` 前缀的十六进制字符串），转换后才能与 `libc.sym['puts']` 做减法计算出 `libc` 加载基址。

### 3. 多函数地址确定远程 `libc` 版本的小技巧

注意到 `main()` 同时打印了 `puts`、`fflush`、`read`、`write` 四个函数的真实地址：
- 由于页对齐（Page Alignment，一页为 `0x1000` 字节），即使开启了 ASLR，每个函数真实地址的**最后 3 位十六进制（低 12 bit）始终等于它在 `libc.so` 中的静态偏移低 12 bit**；
- 在连接远程未知环境时，同时对比两三个函数（例如 `puts` 和 `read`）的后三位，就能在 libc 数据库（如 `libc.rip` / `LibcSearcher`）中唯一定位目标服务器所使用的 `libc` 版本。

![本地验证结果](/assets/posts/ctfshow-pwn-047/exp-run.jpg)

## 复盘

- **先看输出函数再选解析函数**：`write` 吐出的是小端序原始内存字节，对应 `u32()` / `u64()`；`printf("%p")` / `printf("%x")` 吐出的是 ASCII 十六进制文本，对应 `int(..., 16)`。
- 程序同时给出了 `gift`（`.data` 段现成的 `"/bin/sh"` 地址 `0x0804B028`），因此参数既可以用 `libc` 内搜索到的 `"/bin/sh"`，也可以直接用程序自带的 `0x0804B028`。

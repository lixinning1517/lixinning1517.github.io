---
title: "Base64 与字节串：别让编码绕晕"
category: "Crypto"
platform: "本地练习"
date: "2026-11-26"
tags: ["编码", "Python"]
summary: "用一段 UTF-8 文本走一遍编码和解码，记下字节串、字符集和填充符各管哪一步。"
sample: true
---

## 题目信息

把一段 UTF-8 文本转成可在文本协议内传输的形式，再复原原文。

## 解题步骤

字符串先编码为字节，Base64 再把字节映射为可打印字符。解码时按相反顺序处理。

~~~python
import base64

data = "刷题手记".encode("utf-8")
encoded = base64.b64encode(data)
assert base64.b64decode(encoded).decode("utf-8") == "刷题手记"
~~~

## 复盘

Base64 用来表达数据。回看输入时，先分清手里是文本还是原始字节，再选转换函数。

---
title: CS0901 Combinatorics HW2
date: 2026-12-17 19:20:02
categories: Homework
tags: [Combinatorics, 生成函数, 递推关系, Fibonacci 数列]
description: CS0901 组合数学 作业 2 解答
---

{% asset_link hw2.pdf 作业题目（PDF） %}

## Problem 1

非常重要的基础题。

![用生成函数求解三阶递推关系](image-1.png)

算封闭式还是比较简单。

对于最后一步：$\frac{1}{1-r}=\sum\limits_{n=0}^{\infty} r^n$，分别代入 $r=2x$ 和 $r=x$；从 $\frac{1}{1-x}=\sum\limits_{n=0}^{\infty} x^n$ 两边求导得到 $\frac{1}{(1-x)^2}=\sum\limits_{n=1}^{\infty} nx^{n-1}$，再两边同时乘 $x$ 有 $\frac{x}{(1-x)^2}=\sum\limits_{n=1}^{\infty} nx^n$。

核心是因式分解。以及拆分后的待定系数法。

## Problem 2

### (1)

其实很蠢啊。

问递推式考虑第 $n$ 个选没选。

- 不选：$f(n-1)$；
- 选：不能选 $n-1$，所以方案数 $f(n-2)$。

因此 $f(n)=f(n-1)+f(n-2)$。边界 $f(0)=1,f(1)=2$。

### 🌟(2)

求递推一样的考虑第 $n$ 个选没选。$f(n,k)=f(n-1,k)+f(n-2,k-1)$。

边界：$f(0,0)=1,f(0,k)=0(k\ge 1)$ 以及 $f(1,0)=1,f(1,1)=1,f(1,k)=0(k\ge 2)$。

假设选出来的序列是 $\left\{ a_k \right\}$，那么 $a_{i+1}\ge a_{i}+2$。构造 $b_i=a_i-(i-1)$，那么 $1\le b_1<b_2<\cdots<b_k\le n-(k-1)$。容易发现是一一对应的。所以 $f(n,k)=\binom{n-k+1}{k}$。

完整答案：$f(n,k)=\begin{cases} \binom{n-k+1}{k}, & n\ge 2k-1,k\ge 1 \\ 0, & n<2k-1,k\ge 1 \\ 1, & k=0 \end{cases}$。

生成函数的部分我感觉我还没搞懂。

![根据相邻两个 1 之间的空位构造生成函数](image-3.png)

记住：$\frac{1}{(1-x)^r}=\sum\limits_{m\ge 0} \binom{m+r-1}{r-1}x^m$。

- 怎么得到的？
- 把它看成 $r$ 个 $\frac{1}{1-x}$ 相乘，然后用二项式展开。隔板法。

代入 $r=k+1$ 有 $\frac{1}{(1-x)^{k+1}}=\sum\limits_{m\ge 0} \binom{m+k}{k}x^m$。

因此 $F_k(x)=x^{2k-1}\sum\limits_{m\ge 0}\binom{m+k}{k}x^m$。

乘上 $x^{2k-1}$ 相当于每一项的指数增加 $2k-1$。令 $m=n-(2k-1)$，从而 $f(n,k)=\binom{n-k+1}{k}$。

### 🌟(3)

Fib 可以通过铺砖来递推：设一条长度为 $n$ 的走廊，铺砖可以用长度为 1 的和长度为 2 的砖。设 $T(n)$ 为铺砖的方案数。那么考虑最后一条砖的长度，可以得到 $T(n) = T(n-1) + T(n-2)$。边界 $T(0)=1,T(1)=1$。

假设总共有 $k$ 条砖，那么有 $n-k$ 条长度为 2。方案数为 $\binom{k}{n-k}$。

所以就有 $T(n)=\sum\limits_{k\ge 0} \binom{k}{n-k}$。

$F_0=0,F_1=1$，所以 $F_{n+1}=T(n)$。

🌟与 (2) 的联系：$\sum\limits_{k\ge 0}\binom{k}{n-k}=\sum\limits_{j\ge 0}\binom{n-j}{j}=\sum\limits_{j\ge 0}f(n-1,j)=f(n-1)=F_{n+1}(n\ge 1)$。

## 🌟Problem 3

### (1)

选每一项的贡献是：$rx^r$。因此 $f(n,k)=[x^n](x+2x^2+3x^3+ \cdots )^k$。

由 $\frac{1}{1-x}=\sum\limits_{n\ge 0}x^n$ 两边求导再同乘 $x$ 得到 $\frac{x}{(1-x)^2}=\sum\limits_{n\ge 1}nx^n$。

所以 $f(n,k)=[x^n]\left(\frac{x}{(1-x)^2}\right)^k=[x^n]\frac{x^k}{(1-x)^{2k}}$。

化简：$f(n,k)=[x^n]x^k(1-x)^{-2k}=[x^{n-k}] (1-x)^{-2k}$。

利用 $\frac{1}{(1-x)^r}=\sum\limits_{m\ge 0}\binom{m+r-1}{r-1}x^m$ 即 $[x^m](1-x)^{-r}=\binom{m+r-1}{r-1}$，令 $m=n-k,r=2k$ 可得 $[x^{n-k}](1-x)^{-2k}=\binom{n+k-1}{2k-1}$。

所以 $f(n,k)=\begin{cases} \binom{n+k-1}{2k-1}, & n\ge k \\ 0, & n<k \end{cases}$。

### (2)

选一项的贡献是 $x^r$。因此 $f(n,k)=[x^n](x^c+x^{c+1}+ \cdots )^{k}=[x^n]\frac{x^{ck}}{(1-x)^k}=[x^{n-ck}](1-x)^{-k}$。

同样利用 $[x^m](1-x)^{-r}=\binom{m+r-1}{r-1}$，令 $m=n-ck,r=k$，可得 $[x^{n-ck}](1-x)^{-k}=\binom{n-(c-1)k-1}{k-1}$。

所以 $f(n,k,c)=\begin{cases} \binom{n-(c-1)k-1}{k-1}, & n\ge kc \\ 0, & n<kc \end{cases}$。

### Summary

对于「有序整数之和」类型的 OGF 题：先用一个位置的 GF 描述选择规则，再通过乘法让指数自动相加。

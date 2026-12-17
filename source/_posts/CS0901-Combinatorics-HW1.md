---
title: CS0901 Combinatorics HW1
date: 2026-12-17 19:20:01
categories: Homework
tags: [Combinatorics, 二项式系数, 单位根筛选, Catalan 数]
description: CS0901 组合数学 作业 1 解答
---

{% asset_link hw1.pdf 作业题目（PDF） %}

## Problem 1

### (1)

由 $\sum\limits_{k=0}^{2n} \binom{2n}{k}=2^{2n}$，$\sum\limits_{k=0}^{2n} (-1)^k \binom{2n}{k}=0$，两式相加奇数项抵消了，偶数项加了两遍，所以

$$\sum\limits_{k=0}^{n} \binom{2n}{2k}=2^{2n-1}.$$

### 🌟(2)

![用三次单位根筛选二项式系数](image-4.png)

单位根筛选可以把 $3$ 的倍数的下标筛出来。$(1+1)^{3n}+(1+\omega)^{3n}+(1+\omega^2)^{3n}=\sum\limits_{j=0}^{3n} \binom{3n}{j}(1+\omega^j+\omega^{2j})$。

$\omega=e^{\frac{2\pi i}{3}}=-\frac{1}{2}+\frac{\sqrt{3}}{2}i$，所以 $\omega+1=-\frac{1}{2}+\frac{\sqrt{3}}{2}i+1=\frac{1}{2}+\frac{\sqrt{3}}{2}i=e^{\frac{i \pi}{3}}$，$\omega^2+1=-\frac{1}{2}-\frac{\sqrt{3}}{2}i+1=\frac{1}{2}-\frac{\sqrt{3}}{2}i=e^{\frac{-i \pi}{3}}$。那么 $(1+\omega)^{3n}=e^{in \pi}=(-1)^n$，$(1+\omega^2)^{3n}=e^{-in \pi}=(-1)^n$。

所以答案为 $\frac{2^{3n}+2(-1)^n}{3}$。

![三次单位根的求和公式及其组合意义](image-9.png)

## Problem 2

考虑组合意义。

- 从 $n$ 个球里面先选 $m$ 个球，再从这 $m$ 个球里面选 $k$ 个球。等价于从 $n$ 个球里先直接选 $k$ 个球，再从剩下的 $n-k$ 个球里面选 $m-k$ 个球。
- 从 $n+r+1$ 个球中选 $n+1$ 个球，可以直接选，也可以枚举第 $n+1$ 个球的位置 $n+1+k$（$k=0,1,2,\ldots,r$），那么剩下 $n$ 个球只能在前 $n+k$ 个球中选，求和即可。
- 由 $\binom{n}{k}k=\binom{n-1}{k-1}n$，得 $\sum\limits_{k=0}^{n} \binom{n}{k}^2 k=n\sum\limits_{k=0}^{n} \binom{n}{k}\binom{n-1}{k-1}=n \sum\limits_{k=0}^{n} \binom{n}{k}\binom{n-1}{n-k}=n \binom{2n-1}{n}$。最后一个等号是范德蒙德卷积。
  - 另法：
  - ![通过标记一个元素证明带权二项式恒等式](image-5.png)
- $\binom{b+i}{a}=\sum\limits_{j=0}^{a} \binom{b}{a-j}\binom{i}{j}$ 组合意义就是枚举前 $b$ 个选了多少个，剩下的 $i$ 个选多少个。利用这个式子展开 $\sum\limits_{i=0}^{a} \binom{a}{i}\binom{b+i}{a}=\sum\limits_{i=0}^{a}\sum\limits_{j=0}^{a} \binom{a}{i}\binom{b}{a-j}\binom{i}{j}=\sum\limits_{j=0}^{a} \binom{b}{a-j}\binom{a}{j}2^{a-j}=\sum\limits_{i=0}^{a}\binom{a}{i}\binom{b}{i}2^i$，其中倒数第二个等号用到了 $\sum\limits_{i=0}^{a} \binom{a}{i}\binom{i}{j}=\binom{a}{j}2^{a-j}$，可以理解为从 $a$ 个球中筛选两次选 $j$ 个球，等价于先选 $j$ 个球，再从剩下的 $a-j$ 个球中选任意个球（第一次筛选哪些球被筛过了）；最后一个等号是换指标。
  - 🌟另法：
  - ![按照两个不同的集合大小计算有序对数量](image-6.png)
  - **不要一开始就凭空寻找集合。先把等式两边的组合数翻译成“选择动作”，再尝试让两边描述同一批对象，只是采用了不同的计数顺序。**

## 🌟Problem 3

太神奇了。

先拆分成每个元素单独分开看，然后观察性质，转化为隔板法计数。

有 OI 题的感觉了。

![按连续满行数分类计算合法集合系统的数量](image-7.png)

## Problem 4

### (1)

假设有 $k$ 个 $1$，那么有 $mn+1-k$ 个 $1-m$。

$k+(mn+1-k)(1-m)=1\implies k=mn-n+1$

所以有 $mn-n+1$ 个 $1$，$n$ 个 $1-m$。

### 🌟(2)

存在性：先把整个数列的前缀和算出来，然后找到其中达到最小值的最后的一项。把它后面的那一项作为起点绕一个环，那么从这个起点开始的前缀和都是正的。

![正前缀和循环移位的存在性与唯一性证明](image-8.png)

唯一性用正向推导。

### 🌟(3)

根据第二问引申过来的。

先不考虑限制前缀和的条件，有 $\binom{mn+1}{n}$ 种方案。

存在唯一一个位置使得从它开始的前缀和都是正的，所以有 $\frac{\binom{mn+1}{n}}{mn+1}=\frac{1}{(m-1)n+1}\binom{mn}{n}$ 种方案。

$m=2$ 时变成 $\frac{1}{n+1}\binom{2n}{n}=C_n$

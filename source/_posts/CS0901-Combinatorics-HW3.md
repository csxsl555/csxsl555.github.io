---
title: CS0901 Combinatorics HW3
date: 2026-12-17 19:20:03
categories: Homework
tags: [Combinatorics, 容斥原理, 项链计数, Möbius 函数, Sperner 定理]
description: CS0901 组合数学 作业 3 解答
---

{% asset_link hw3.pdf 作业题目（PDF） %}

## Problem 1

### (1)

考虑组合意义。假设现在有 $n+m$ 个物品，其中 $n$ 个是特殊物品，$m$ 个是非特殊物品。要求从 $m$ 个非特殊物品中选出 $k$ 个物品的方案数。等式右边就是结果 $\binom{m}{k}$。

对所有大小为 $i$ 的特殊元素集合 $J$，要求 $J$ 中的元素全部被选入，其余元素不限。固定 $J$ 后有 $\binom{n+m-i}{k-i}$ 种选法，因此所有 $i$ 重交的大小之和为 $\binom ni\binom{n+m-i}{k-i}$。由容斥原理，排除所有特殊元素后的选法数为左侧交替和；直接计数为 $\binom mk$。

所以 $\sum\limits_{i=0}^{n} (-1)^i \binom{n}{i}\binom{n + m - i}{k - i} = \binom{m}{k}$。

### (2)

$D_t$ 是错排方案数。

对于等式左边，考虑只在固定的 $k$ 个位置中出现不动点，枚举不动点个数，然后计算排列总数求和。即 $\sum\limits_{i=0}^{k} \binom{k}{i} D_{n-i}$。

等式右边就是枚举剩下 $n-k$ 个位置中出现的不动点数量，然后直接计算排列数，容斥后得到的就是在这 $n-k$ 个位置中没有不动点出现。即 $\sum\limits_{j=0}^{n-k} (-1)^j \binom{n-k}{j}(n-j)!$。

## Problem 2

### (1)

从一条长度为 $n$ 的序列中选 $k$ 个不相邻的元素，若 $k=0$ 答案为 1。

若 $k>0$，设选的位置是 $a_1<\cdots <a_k$，其中 $a_{i+1} \ge a_i + 2$。令 $b_i=a_i-(i-1)$，则 $1\le b_1<\cdots <b_k\le n-k+1$。逆映射 $a_i=b_i+(i-1)$ 保证原序列中相邻选中点至少隔一个位置。因此合法选集与 $[n-k+1]$ 的 $k$ 元子集一一对应，方案数为 $\binom{n-k+1}{k}$。

所以答案为 $\begin{cases} \binom{n-k+1}{k}, & 2k - 1 \le n \\ 0, & 2k - 1 > n \end{cases}$。

### (2)

序列变成了一个环，考虑 1 号元素选不选：

- 选：$n$ 不能选，$2$ 也不能选，相当于剩下 $n-3$ 个元素中选 $k-1$ 个不相邻的元素，方案数为 $\binom{n-k-1}{k-1}$。
- 不选：相当于剩下 $n-1$ 个元素中选 $k$ 个不相邻的元素，方案数为 $\binom{n-k}{k}$。

所以答案为 $\binom{n-k-1}{k-1}+\binom{n-k}{k}=\frac{k}{n-k} \binom{n-k}{k} + \binom{n-k}{k}=\frac{n}{n-k}\binom{n-k}{k}$。

### 🌟(3)

固定以第一对夫妻的男性为起点，那么男女交替，男性的位置选法有 $(n-1)!$ 种。

假设男性的位置固定为 $M_1, \ldots ,M_n$，记 $M_i$ 与 $M_{i+1}$ 之间的空位为 $s_i$，$W_i$ 为 $M_i$ 的妻子。那么 $W_i$ 不能坐在 $s_{i-1}$ 或 $s_i$。

定义坏事件：

- $E_{i,L}$：妻子 $W_i$ 坐在 $s_{i-1}$。
- $E_{i,R}$：妻子 $W_i$ 坐在 $s_i$。

总共有 $2n$ 个坏事件。

根据容斥原理，假设现在有 $k$ 个坏事件发生。

![用圆环上互不相邻的边表示可以同时发生的坏事件](image.png)

![固定若干个坏事件后计算剩余座次](image-1.png)

所以女性的安排方案数是 $\sum\limits_{k=0}^{n} (-1)^k \frac{2n}{2n-k}\binom{2n-k}{k}(n-k)!$。

所以答案为 $(n-1)!\sum\limits_{k=0}^{n} (-1)^k \frac{2n}{2n-k}\binom{2n-k}{k}(n-k)!$。

## Problem 3

### 🌟(1)

展开 $g$：

$\sum\limits_{d|n}\varphi(\frac{n}{d})g(d)=\sum\limits_{d|n}\varphi(\frac{n}{d})\sum\limits_{e|d}ef(e)$

交换求和顺序：

$\sum\limits_{d|n}\varphi(\frac{n}{d})\sum\limits_{e|d}ef(e)=\sum\limits_{e|n}ef(e) \sum\limits_{d|n,e|d}\varphi(\frac{n}{d})$

令 $d=et$：

$\sum\limits_{e|n}ef(e) \sum\limits_{d|n,e|d}\varphi(\frac{n}{d})=\sum\limits_{e|n}ef(e) \sum\limits_{t| \frac{n}{e}} \varphi(\frac{n}{et})$

由 $\sum\limits_{d|n}\varphi(d)=n$：

$\sum\limits_{e|n}ef(e) \sum\limits_{t| \frac{n}{e}} \varphi(\frac{n}{et})=\sum\limits_{e|n}ef(e) \cdot \frac{n}{e}=n\sum\limits_{e|n}f(e)=nh(n)$

所以 $h(n)=\frac{1}{n}\sum\limits_{d|n}\varphi(\frac{n}{d})g(d)$

### 🌟(2)

所有有起点的长度为 $n$ 的序列，一共有 $q^n$ 个。

考虑序列的最小周期为 $d$，则序列可以看作是长度为 $d$ 的序列重复 $\frac{n}{d}$ 次。

假设最小周期为 $d$ 的项链数（旋转等价类数）一共有 $M(d)$ 条，那么它们一共对应 $dM(d)$ 个有起点的长度为 $n$ 的序列。

将所有可能的最小周期 $d$ 加起来，得到 $q^n=\sum\limits_{d|n} dM(d)$。

接下来数长度为 $n$ 的不同项链。按照最小周期分类：$N_n=\sum\limits_{d|n}M(d)$。

联系上一问，可以得到 $N_n=\frac{1}{n}\sum\limits_{d|n}\varphi(\frac{n}{d})q^d$。

## Problem 4

先考虑一条链 $C=\left\{ 1,2,3,4 \right\}$。

莫比乌斯函数的递推公式：$\mu_C(x,x)=1,\mu_C(x,y)=-\sum\limits_{x\le z<y} \mu_C(x,z)$。

对于一元链上的偏序集：

- 当 $b=a+1$ 时，$\mu_C(a,b)=-\mu_C(a,a)=-1$。
- 当 $b=a+2$ 时，$\mu_C(a,b)=-\mu_C(a,a)-\mu_C(a,a+1)=0$。
- 当 $b=a+3$ 时，$\mu_C(a,b)=-\mu_C(a,a)-\mu_C(a,a+1)-\mu_C(a,a+2)=0$。

所以可以得到一个重要结论：$\mu_C(a,b)=\begin{cases} 1, & b=a \\ -1, & b=a+1 \\ 0, & b\ge a+2 \end{cases}$。

现在回到原问题考虑四维的情况。

![四条链的乘积上的 Möbius 函数](image-2.png)

如果有 $r$ 个坐标增加 1，其他坐标都相等，那么 $\mu_P(x,y)=(-1)^r$。

所以只有 $r=1$ 或 $r=3$ 时，莫比乌斯函数为负。

- $r=1$：$\binom{4}{1}\cdot 3\cdot 4^3=768$；
- $r=3$：$\binom{4}{3}\cdot 3^3 \cdot 4=432$。

两种情况加起来：1200 对。

- 乘积偏序集公式 $\mu_P(x,y)=\prod\limits_{i=1}^{4} \mu_C(a_i,b_i)$ 太神奇了……

## Problem 5

只有 $a|b$ 时才会有非零值。若 $b=ad$，则区间 $[a,b]$ 中每个数为 $ae$，其中 $e|d$。所以区间 $[a,b]$ 与区间 $[1,d]$ 同构。

因此 $\mu(a,b)=\mu_{\mathrm{nt}}(d)$，其中 $\mu_{\mathrm{nt}}$ 是数论中的莫比乌斯函数。

因为 $d\le 100$，所以只可能有 1 或 3 个不同素因子。因为最小的五素数乘积 $2\cdot 3\cdot 5\cdot 7\cdot 11>100$。

- 一个素因子：$d$ 是不超过 100 的素数。
- 三个素因子：设 $p<q<r$。若 $p\ge 3$，那么三素数乘积至少为 $3\cdot 5\cdot 7>100$。所以 $p=2$。若 $q\ge 7$，则乘积至少为 $2\cdot 7\cdot 11>100$。所以 $q=3,5$。$q=3$ 有 $r=5,7,11,13$；$q=5$ 有 $r=7$。所以这类的比值为 30、42、66、78、70。

对于一个合法的比值 $d$，贡献为 $\left\lfloor \frac{100}{d} \right\rfloor$。

![按比值的素因子个数统计有序对](image-3.png)

最终概率：$\frac{179}{10000}$。

## Problem 6

容易发现假设所有 $a_i$ 均为正没有影响。

设选正号的集合为 $S$，那么 $s(S)=\sum\limits_{i \in S} a_i-\sum\limits_{i \notin S} a_i=2\sum\limits_{i \in S} a_i-\sum\limits_{i=1}^{n} a_i$。

如果两个集合 $S \subsetneq T$，那么 $s(T)-s(S)=2\sum\limits_{i \in T \setminus S} a_i\ge 2$。

但是目标区间是 $(x-1,x+1)$，不可能 $s(S)$ 与 $s(T)$ 都在这个区间内。

假设 $\mathcal{F}=\left\{ S \subseteq [n] :s(S) \in (x-1,x+1)\right\}$。那么 $S$ 与 $T$ 不可能都属于 $\mathcal{F}$。所以 $\mathcal{F}$ 是反链。

由 Sperner 定理，$|\mathcal{F}|\le \binom{n}{\lfloor n/2 \rfloor}$。

具体证明懒得写了。

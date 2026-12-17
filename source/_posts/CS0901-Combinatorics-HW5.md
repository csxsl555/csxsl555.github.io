---
title: CS0901 Combinatorics HW5
date: 2026-12-17 19:20:05
categories: Homework
tags: [Combinatorics, 图着色, 独立集, 二分图匹配, Hall 定理]
description: CS0901 组合数学 作业 5 解答
---

{% asset_link hw5.pdf 作业题目（PDF） %}

## Problem 1

### (1)

归纳法。

加入一个新点，图的色数最多增加 1。如果一个点的度数小于图的色数，则可以将该点涂上原有颜色而不增加色数。

$n=1$ 时图和补图都只有一个顶点，两者色数都是 1，等号成立。

假设结论对所有 $n-1$ 点图成立，其中 $n\ge 2$。任取 $v \in V(G)$，记 $p=\chi(G-v)$，$q=\chi(\overline{G-v})=\chi(\overline{G}-v)$。归纳假设给出 $p+q\le n$。

- 若 $p+q\le n-1$，即使两个图都各增加一种颜色，也有 $\chi(G)+\chi(\overline{G})\le (p+1)+(q+1)\le n+1$。
- 若 $p+q=n$，则对于同一个顶点，图与补图中的度数满足 $d_G(v)+d_{\overline{G}}(v)=n-1<p+q$。所以不可能同时有 $d_G(v)\ge p$ 和 $d_{\overline{G}}(v)\ge q$。至少一个图满足新顶点度数小于原色数，因此这一图可以延续原有颜色，另一图至多增加一种颜色。于是 $\chi(G)+\chi(\overline{G})\le p+q+1=n+1$。

归纳完成。

### (2)

等式右边如果是整数，那么 $n$ 是奇数。

由第一问及均值不等式可知 $\chi(G)\chi(\overline{G})\le \frac{(n+1)^2}{4}$。取等当且仅当 $\chi(G)=\chi(\overline{G})=\frac{n+1}{2}$。

![用完全图和独立集构造色数乘积达到上界的图](image.png)

图 G 中两个点集之间不能有边。

![由补图的结构计算色数](image-1.png)

## Problem 2

![用十个顶点构造最大独立集与最优着色的反例](image-2.png)

![计算最大独立集中同色顶点的比例](image-3.png)

类似于：

![十个顶点的五色着色示意图](image-4.png)

## Problem 3

Hall 定理：对于二分图 $G=(X,Y,E)$，存在一个匹配覆盖 $X$ 的充分必要条件是对于任意 $S\subseteq X$，都有 $|N(S)|\ge |S|$。

对于这道题，由于二分图 $G=(L,R,E)$ 满足 $|L|=|R|=n$ 且没有完美匹配，根据 Hall 定理，存在 $S\subseteq L$，使得 $|N(S)|<|S|$。并且同样存在 $S \subseteq R$ 使得 $|N(S)|<|S|$。

设 $S_L$ 为所有 $L$ 满足条件的子集中顶点数最少的那个，$S_R$ 为所有 $R$ 满足条件的子集中顶点数最少的那个。

我们证明 $S_L$ 满足性质 1，$S_R$ 同理。显然此时 $|S_L|\ge |N(S_L)|+1$，只需证明 $|S_L|\le |N(S_L)|+1$。

从 $S_L$ 中任意删掉一个顶点，此时会得到一个规模小于 $S_L$ 的集合 $S^*$。由于 $S_L$ 是最小的满足条件的子集，所以对于 $S^*$ 有 $|S^*|=|S_L|-1\le |N(S^*)|\le |N(S_L)|$，这样就得到了 $|S_L|\le |N(S_L)|+1$。所以 $S_L$ 满足性质 1：$|S_L|=|N(S_L)|+1$。

接下来证明性质 3。把性质 1 的结论代入 $S*$ 的不等式可以得到 $|N(S^*)|=|N(S_L)|$，说明 $S_L$ 中任意删掉一个顶点都不会减少它的邻居数量。这就得到了 $N(S_L)$ 中的每个点都有至少两个邻居。

因此 $S_L$ 和 $S_R$ 都满足性质 1 和性质 3。下面证明它们中至少一个满足性质 2。

构造 $T=R\setminus N(S_L)$，显然有 $N(T)\subseteq L\setminus S_L$。$|T|=|R|-|N(S_L)|=n-|N(S_L)|=n-(|S_L|-1)=n-|S_L|+1$，$|N(T)|\le |L|-|S_L|=n-|S_L|$。

由于 $|N(T)|<|T|$，所以 $T$ 也是一个不满足条件的子集，于是根据 $S_R$ 的最小性，得到 $|T|=n-|S_L|+1\ge |S_R|$。

从而 $|S_L|+|S_R|\le n+1$。其中至少一个会满足性质 2：$|S|\le \left\lceil \frac{n}{2} \right\rceil$。

## Problem 4

![利用 Hall 定理证明两组集合之间存在完美匹配](image-5.png)

## Problem 5

Problem 2 的反例依然适用。

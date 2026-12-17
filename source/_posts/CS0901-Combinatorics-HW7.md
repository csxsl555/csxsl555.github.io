---
title: CS0901 Combinatorics HW7
date: 2026-12-17 19:20:07
categories: Homework
tags: [Combinatorics, 单调子序列, Ramsey 理论, van der Waerden 定理, 图着色]
description: CS0901 组合数学 作业 7 解答
---

{% asset_link hw7.pdf 作业题目（PDF） %}

## Problem 1

设原序列为 $a_1,\ldots,a_n$。对每个 $i$，令 $I_i,D_i,C_i$ 分别是以 $a_i$ 结尾的最长严格递增、严格递减、常值子序列的长度。

若 $i<j$，则 $a_i<a_j$ 时可把 $a_j$ 接到以 $a_i$ 结尾的最长严格递增子序列后面，因此 $I_j>I_i$。同理，$a_i>a_j$ 时有 $D_j>D_i$，$a_i=a_j$ 时有 $C_j>C_i$。所以所有位置的三元标签 $(I_i,D_i,C_i)$ 两两不同。

假设三种目标子序列均不存在，三个长度至多分别为 $r-1,s-1,t-1$，故

$$n\le (r-1)(s-1)(t-1)\le rst,$$

与 $n>rst$ 矛盾。若 $r,s,t$ 中有一个等于 1，任一单元素子序列已经满足相应条件。

## Problem 2

设 $R_c(3)$ 为保证任意 $c$ 色边染色出现单色三角形的完全图顶点数。由 Ramsey 定理，它是有限的。取 $N=R_c(3)-1$，在顶点 $0,1,\ldots,N$ 上构造完全图。对任意 $a<b$，用子集 $\{a+1,\ldots,b\}$ 的颜色给边 $\{a,b\}$ 染色。

由 $R_c(3)$ 的定义，存在同色三角形，记其顶点为 $a<b<d$。取

$$X=\{a+1,\ldots,b\},\qquad Y=\{b+1,\ldots,d\}.$$

两集合非空且不交，$X\cup Y=\{a+1,\ldots,d\}$。三集合分别对应三角形的三条边，所以同色。

## Problem 3

对 $c$ 归纳。$c=1$ 时取 $w(1,\ell)=\ell+1$，令首项与公差都为 1。现设 $c\ge2$，记 $q=w(c-1,\ell)$，并令

$$N=W(c,\ell q+1),$$

其中 $W(c,L)$ 是普通 van der Waerden 定理中保证出现长度为 $L$ 的单色等差数列所需的区间长度。任取 $[N]$ 上的 $c$ 色染色，由普通定理可得到同色序列

$$a,a+d,\ldots,a+\ell qd$$

其中 $a,d$ 为正整数，记其颜色为 $C$。当 $\ell\ge1$ 时，有 $qd\le \ell qd<N$，所以 $d,2d,\ldots,qd$ 都已染色。

若某个 $jd$ 也是颜色 $C$，其中 $1\le j\le q$，就在长数列中选取

$$a,a+jd,\ldots,a+\ell jd.$$

末项没有越过 $a+\ell qd$，而所选各项与公差 $jd$ 都是颜色 $C$。

若 $d,2d,\ldots,qd$ 都避开颜色 $C$，则把 $jd$ 所用的颜色赋给 $j\in[q]$，得到至多 $c-1$ 色的染色。按归纳假设，其中存在同色的

$$b,b+e,\ldots,b+\ell e,\quad e.$$

把这些数都乘以 $d$，就得到原染色中首项为 $bd$、公差为 $ed$ 的所求数列，公差也与各项同色。故 $w(c,\ell)\le W(c,\ell w(c-1,\ell)+1)$。

若允许 $\ell=0$，直接取 $a=d=1$，区间 $[1]$ 即可。

## Problem 4

对图 $G$ 取使用恰好 $\chi(G)$ 种颜色的正常着色，把同色顶点归为一组。若有两组之间没有边，把它们合成同一种颜色后，仍然是正常着色，就只需要 $\chi(G)-1$ 种颜色，与 $\chi(G)$ 的最小性矛盾。因此每对不同颜色组之间都有边。

这样所需的最少边数就是 $\binom{\chi(G)}{2}$。

## Problem 5
### (1)

考虑每个点 $w$ 对于 $deg(u)+deg(v)-t(\left\{ u,v \right\} )$ 的贡献：

- 若 $w$ 与 $u$ 相邻但不与 $v$ 相邻，则 $w$ 计入 $deg(u)$，不计入 $deg(v)$，也不计入 $t(\left\{ u,v \right\} )$，贡献为 1。
- 若 $w$ 与 $v$ 相邻但不与 $u$ 相邻，则贡献为 1。
- 若 $w$ 与 $u,v$ 都相邻，则 $w$ 计入 $deg(u)$ 和 $deg(v)$，也计入 $t(\left\{ u,v \right\} )$，贡献为 1。
- 若 $w$ 与 $u,v$ 都不相邻，则贡献为 0。

因此每个点的贡献为 0 或 1，把每个点的贡献相加可知 $deg(u)+deg(v)-t(\left\{ u,v \right\} )\le n$。

### (2)

把第 (1) 问的不等式对所有边相加。一个固定顶点的度数被加了 $deg(v)$ 次，一个固定三角形被计算了 3 次。于是 $\sum\limits_{(u,v) \in E}(deg(u)+deg(v)-t(\left\{ u,v \right\} ))=\sum\limits_{u \in V}deg(u)^2-3t(G)\le mn$。

移项得 $t(G)\ge \frac{1}{3}\left(\sum\limits_{u \in V}deg(u)^2-mn\right)$。

由 Cauchy–Schwarz 不等式，$\sum\limits_{u \in V}deg(u)^2\ge \frac{1}{n}\left(\sum\limits_{u \in V}deg(u)\right)^2=\frac{4m^2}{n}$。因此 $t(G)\ge \frac{4m^2-mn^2}{3n}=\frac{m}{3n}(4m-n^2)$。

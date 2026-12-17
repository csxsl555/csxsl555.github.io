---
title: CS0901 Combinatorics HW11
date: 2026-12-17 19:20:11
categories: Homework
tags: [Combinatorics, 概率方法, 图着色, 超图, 独立集]
description: CS0901 组合数学 作业 11 解答
---

{% asset_link hw11.pdf 作业题目（PDF） %}

## Problem 1

记 $K_n$ 的总边数为 $N=\binom{n}{2}=\frac{n(n-1)}{2}$。

独立且等概率地从所有 $n!$ 种顶点排列中随机抽取 $k$ 个排列。对于第 $i$ 个排列 $\pi_i$，如果 $\left\{ u,v \right\}$ 是 $G$ 的一条边，就在 $K_n$ 中把边 $\left\{ \pi_i(u),\pi_i(v) \right\}$ 划入副本 $G_i$。

这样就得到了 $K_n$ 中的 $k$ 个随机子图 $G_1, \ldots ,G_k$，每个子图 $G_i$ 都与 $G$ 同构（所以都不含 $H$），且它们之间相互独立。

考虑 $G_i$ 中恰有 $m$ 条边，占用了 $K_n$ 的总计 $N$ 条边中的 $m$ 条。由于顶点编号是均匀随机打乱的，所以 $K_n$ 中每条边的地位都完全平等，因此：
- $K_n$ 的每一条边被 $G_i$ 覆盖的概率 $p$ 都是一样的。
- 每次放进去的 $G_i$ 总共恰好覆盖 $m$ 条边，所以“覆盖边数的期望”是 $m$。

由期望的线性性可知（把所有 $N$ 条边的概率加起来）：$N\cdot p=m\implies p=\frac{m}{N}$。

所以 $K_n$ 中某一条边 $e=\left\{ x,y \right\}$ 没有被某个副本 $G_i$ 覆盖的概率为 $1-p=1-\frac{m}{N}$。由于 $k$ 个副本是独立的，$e$ 没有被任何副本覆盖的概率为 $(1-\frac{m}{N})^k$。即 $\operatorname{Pr}\left[ e \notin \bigcup\limits_{i=1}^k E(G_i) \right]=(1-\frac{m}{N})^k$。

利用 Union Bound（并集界）可知，至少有一条边没有被覆盖的概率为：

$$
\begin{aligned}
&\operatorname{Pr}[\text{至少一条边未被覆盖}]\\
&=\operatorname{Pr}\left[ \bigcup\limits_{e \in E(K_n)}\left\{ e \notin \bigcup\limits_{i=1}^k E(G_i) \right\}  \right]\\
&\le \sum\limits_{e \in E(K_n)} \operatorname{Pr}\left[ e \notin \bigcup\limits_{i=1}^k E(G_i) \right]\\
&=N(1-\frac{m}{N})^k.
\end{aligned}
$$

利用不等式 $1-x\le e^{-x}$：$N(1-\frac{m}{N})^k\le N(e^{-\frac{m}{N}})^k=Ne^{-\frac{km}{N}}$。

由题意 $k> \frac{n^2 \ln n}{m}$，有 $\frac{km}{N}>\frac{n^2 \ln n}{\frac{n^2}{2}}=2\ln n$，代入化简得 $\operatorname{Pr}[\text{至少一条边未被覆盖}]\le Ne^{-\frac{km}{N}}<N\cdot n^{-2}=\frac{n(n-1)}{2n^2}<\frac{1}{2}<1$。

既然“有边未被覆盖”的概率严格小于 1，那么其对立事件“$K_n$ 的所有边都被 $G_1, \ldots ,G_k$ 覆盖”的概率严格大于 0。因此一定存在某一组固定的副本 $G_1, \ldots ,G_k$ 满足 $E(K_n)=\bigcup\limits_{i=1}^k E(G_i)$。

接下来对每条边 $e$ 染色。查看所有包含它的副本编号构成的集合 $\left\{ i \in [k] : e \in E(G_i)\right\}$，把 $e$ 染成这个集合中最小的编号 $i$。

可以验证这种染色方法合法，且 $K_n$ 中没有任何单色的 $H$。

## Problem 2

将 $n$ 个顶点均分成 $r$ 组，每组 $\frac{n}{r}$ 个顶点。规定每条超边从每组中选一个点。边数 $(\frac{n}{r})^r$。

任意去掉一组顶点，剩下的顶点数为 $n(1-\frac{1}{r})$，构成了一个独立集。从而这个构造的独立数满足题意。

接下来只需证明边数符合题意，即 $(\frac{n}{r})^r\ge \frac{\binom{n}{r}}{e^r}$。移项得 $\binom{n}{r}\le (\frac{ne}{r})^r$。

由 $e^r=1+r+ \cdots +\frac{r^r}{r!}+ \cdots >\frac{r^r}{r!}\implies \frac{1}{r!}<(\frac{e}{r})^r$，可知 $\binom{n}{r}=\frac{n^{\underline{r}}}{r!}<\frac{n^r}{r!}<\frac{e^r}{r^r}\cdot n^r=(\frac{ne}{r})^r$。

## Problem 3

以概率 $p$ 独立选取每个顶点。记所选顶点数为 $X$，三个顶点都入选的超边数为 $Y$。由期望的线性性，

$$\mathbb E X=pn,\qquad \mathbb E Y=p^3m.$$

对每条完全入选的超边，指定其中一个顶点删除。相同顶点可能被多条超边指定，所以实际删除至多 $Y$ 个顶点。剩余集合不含超边，且大小至少为 $X-Y$。因此

$$\alpha(\mathcal H)\ge\mathbb E(X-Y)=pn-p^3m.$$

求导可知右边理论最大值取 $p=\sqrt{\frac{n}{3m}}$，此时 $pn-p^3m=\frac{2}{3\sqrt3}\frac{n\sqrt n}{\sqrt m}$。但是 $p$ 不能超过 1。为了保证数量级，令 $p=a \sqrt{\frac{n}{m}}$。

- $p\le 1$：
  - $m\ge c_1n\implies \frac{n}{m}\le \frac{1}{c_1}$，即 $\sqrt{\frac{n}{m}}\le \frac{1}{\sqrt{c_1}}$
  - 因此 $p=a \sqrt{\frac{n}{m}}\le \frac{a}{\sqrt{c_1}}\implies a\le \sqrt{c_1}$
- 保证剩下的点数是正的：
  - $pn-p^3m\ge  0\implies 1-a^2\ge 0 \implies a\le \frac{1}{\sqrt{2}}$。

令 $a=\min\{\sqrt{c_1},1/\sqrt2\}$，并取 $p=a\sqrt{\frac{n}{m}}$。由 $m\ge c_1n$，有 $0<p\le1$。又因为 $p^2m=a^2n$，

$$
pn-p^3m=(1-a^2)pn
\ge \frac a2\,\frac{n\sqrt n}{\sqrt m}.
$$

因此可以取 $c_2=a/2>0$，它只依赖于 $c_1$。

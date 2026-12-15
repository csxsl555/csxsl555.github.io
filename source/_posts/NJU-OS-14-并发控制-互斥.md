---
title: NJU OS 14 - 并发控制：互斥
date: 2026-07-15 20:00:00
tags: [操作系统, OS, 并发, 互斥, mutex, 锁, Peterson算法]
categories: Notes
---

原视频：<https://www.bilibili.com/video/BV1hNdhB1Efe>

<!-- more -->

## 互斥：概念与 API

我们希望引入一个语言机制 / API，使得无论怎么执行，sum 的求和都是对的（能够解决 1 + 1）。

- 互斥：阻止一些代码的并发 / 并行执行。

这就是 Transactional Memory。

在操作系统内核实现互斥：

- 单处理器系统：直接关闭中断处理。
  ```cpp
  disable_interrupt();
  sum++;
  enable_interrupt();
  ```
- 多处理器系统：就算同时关掉所有处理器的中断也没能实现保护。

互斥：API

所有被 lock 标记的代码块都 "mutually exclusive"，因此也叫"mutex lock"。

```cpp
lock();
// critical section
unlock();
```

其实就是把并发消除了。

理解：

- 桌上有一把钥匙
- lock（acquire）：有钥匙，就拿走继续；没有钥匙，需要等待
- unlock（release）：把钥匙放回桌上

我们可以创建多把钥匙。

```cpp
mutex_t lock_a = MUTEX_INIT();
mutex_t lock_b = MUTEX_INIT();

mutex_lock(&lock_a);
// critical section A
mutex_unlock(&lock_a);

mutex_lock(&lock_b);
// critical section B
mutex_unlock(&lock_b);
```

例如：

```cpp
#include <stdio.h>
#include <thread.h>
#include <mutex.h>

mutex_t lk = MUTEX_INIT();

void T_sum(int tid) {
    for (int i = 0; i < 100000; i++) {
        mutex_lock(&lk);
        // critical section
        for (int j = 0; j < 10; j++) {
            sum++;
            asm volatile("" ::: "memory"); // prevent compiler optimization
        }
        mutex_unlock(&lk);
    }
}

int main() {
    spawn(T_sum, 0);
    spawn(T_sum, 1);
    join();
    printf("sum = %d\n", sum);
}
```

输出结果：

```
sum = 2000000
```

## 理解互斥

正确使用锁可以达到 stop_the_world 的效果。

但前提是写对……

从一把大锁保平安开始。但凡需要共享的数据都用一把大锁保护。

```cpp
T1: lock(&l); sum++; unlock(&l);
T2: lock(&I); sum++; unlock(&I);
```

上述代码的问题：
- 线程 T1 和 T2 可能同时执行，导致 sum 的值不正确。
- 因为 sum 是共享数据，应该使用同一把锁来保护。

上了锁就不能并行了。

FAQ：都不并发了，我们还要线程吗？

- 悲观的 Amdahl's Law：
  - 假如有 $\frac{1}{k}$ 的代码是不能并行的，那么加锁后，程序的最大加速比为 $k$。即 $T_{\infty}>\frac{T_1}{k}$
- 乐观的 Gustafson's Law：
  - 能并行的并行计算总是能实现的。即 $T_p<T_{\infty}+\frac{T_1}{p}$（$T_n$ 代表 $n$ 个处理器的运行时间）
- 经典物理：局部性原理
  - 物体对相邻物体的影响需要时间。
  - 推论：任何物理世界模拟皆可以大规模并行。

## 在操作系统上实现互斥：Peterson 算法

Dekker's Algorithm: A process P can enter its critical section if the other does not want to enter, otherwise it may enter only if it is its turn.

Peterson's Algorithm: A process P can enter its critical section if the other does not want to enter, or it has indicated its desire to enter and has given the other process the turn.

可以借助举旗、贴标签、上厕所来理解（生动！）。

- 可以把 Peterson 算法想象成两个人（A 和 B）争抢一个单坑厕所的使用权。为了文明礼让，他们制定了以下动作规则：
  - 举旗（`flag[i] = true`）：表示"我想上厕所"。
  - 贴标签/门上字条（`turn = j`）：表示"如果对方也想上，我让对方先上（谦让）"。
  - 进入门的条件：在门外等待时，如果对方没举旗（不想上） 或者 门上字条写着我的名字（对方刚贴了谦让给我的字条），我就可以进去。
- 标准的 Peterson 算法顺序是：先举旗 -> 再贴谦让标签 -> 在门口看条件等待 -> 进门 -> 出门后放下旗子。

关于 Peterson's Algorithm 的思考：

- 先贴标签再举旗，还对吗？
  - 不对。会破坏互斥性（两人可能同时进入厕所）。
  - A 先贴标签，但是没有举旗，此时线程切换。
  - B 走过来举旗，也贴标签，看条件发现自己可以进入厕所，B 进入厕所。
  - A 回来，举旗，发现也符合条件，A 也进了厕所。
- 如果放下旗子之后（前）把门上的字条撕掉，还对吗？
  - 是对的。
  - "撕掉字条"在代码里相当于修改 turn 的值。当你上完厕所出来，唯一关键的动作是"放下旗子"（`flag[i] = false`），告诉别人"我上完了，你们可以用了"。
  - 别人在门外等待时，看的是你的旗子有没有放下。只要你旗子放下了，别人就能进。
  - 至于门上的字条（turn），它只在你"进门之前"作为谦让的判断依据。你已经从厕所出来了，这时候你是先撕字条再放旗子，还是先放旗子再撕字条，甚至不撕字条直接走人，对其他正在门外等待的人没有任何影响，因为他们看到你旗子放下就会进去了。
  - 结论：退出区的核心是释放自己的意图标志（降旗），修改 turn 不是必须的操作。
- 观察举旗和名字的顺序交换，还对吗？
  - 是对的。
  - 门外的等待条件是："对方没举旗 或者 门上字条是我的名字"。
  - 在逻辑上，这相当于 while (对方举旗 && 字条是对方名字)，也就是必须同时满足这两个条件，我才继续等。
  - 既然是"同时满足"，那么你在门外是"先看对方举旗再看字条"，还是"先看字条再看对方举旗"，结果是一样的。只要有一个条件不满足（比如对方没举旗，或者字条是我的名字），我就能进去。
- 是否存在"两个人谁都无法进入厕所"、"对某一方不公平"等行为？
  - 不存在。Peterson 算法保证了不会死锁，也不会饥饿（绝对公平）。
  - 不会死锁：
    - 因为"字条（turn）"只有一张，它的值最终要么是 A，要么是 B。假设两人都举着旗子在门外等，但字条的值最终是 A。那么 B 看到字条是 A，B 的等待条件满足（字条是对方名字），B 会继续等；但 A 看到字条是 A，A 的等待条件不满足（字条是我的名字），A 就一定会进去。所以必然有一个人能进去。
  - 不会饥饿：
    - 假设 A 特别积极，上完厕所马上又想上。A 举旗、贴字条（turn = B）。如果此时 B 也想上，B 举旗、贴字条（turn = A）。因为 A 刚上完又贴了字条让 B，所以字条最终写着 A。A 发现字条是 A，但 B 举着旗，A 就必须在外面等，让 B 先进。也就是说，你不可能连续两次抢占资源，如果对方在等，你下一次必定会让给对方。

但其实，Peterson 算法在现代处理器上并不可靠，因为现代处理器可能会对内存访问进行乱序执行，导致算法失效。即 load/store 指令不是瞬间完成且生效的，指令也不是按照程序书写的顺序进行。

## 原子指令和 futex

Peterson 算法的路线错误：试图在 load/store 指令上实现互斥。

我们可以把计算机系统改成容易实现互斥的样子。

借助硬件：添加一些指令，帮助我们实现多处理器上的互斥。

错误根源：

```cpp
if (can_go == true) {
    can_go = false; // then function returns
}
```

多线程运行的时候，在 if 判断时 can_go 为 true，但是在执行 can_go = false 时，另一个线程也可能已经进入了临界区。

解决方案：原子指令。

- 一个"不被打断"的 load + 计算 + store：
  - x86：Bus Lock (locked instruction)
  - RISC-V: LR/SC & A 扩展
    - 来自 MIPS: Load-Linked / Store-Conditional (LL/SC)
  - arm: ldxr/stxr, stadd (store add) 指令

eg：spinlock

自旋锁：严重的性能问题！

1. 除了获得锁的线程，其他处理器上的线程都在 **空转**。
   - "一核有难，八核围观"
   - 如果代码执行很久，不如把处理器让给其他线程。
2. 应用程序不能关中断……
   - 持有自旋锁的线程被切换
   - 导致 100% 的资源浪费
   - 如果应用程序能"告诉"操作系统就好了……syscall！

把锁的实现放到操作系统里就好了！

- `syscall(SYSCALL_acquire, &lk)`：试图获得 lk，但如果失败，就切换到其他线程。
- `syscall(SYSCALL_release, &lk)`：释放 lk，并唤醒等待 lk 的线程。
- 剩下的复杂工作都交给内核。
  - 关中断 + 自旋：自旋锁只用来保护操作系统中非常短的代码块
  - 成功获得锁：返回
  - 获得失败：设置线程为"不可执行"并切换

实际上由 futex（fast userspace mutex）来实现。

最后提了一点定量研究方法。

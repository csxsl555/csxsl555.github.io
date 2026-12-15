---
title: NJU OS 16 - 并发控制：信号量
date: 2026-07-15 23:00:00
tags: [操作系统, OS, 并发, 信号量, 同步, 生产者消费者]
categories: Notes
---

原视频：<https://www.bilibili.com/video/BV1yQogB2Esf>

<!-- more -->

## 引言

计算图：DAG。u -> v 代表 u 的计算 happen-before v 的计算。

idea：用互斥锁实现同步。

依赖关系 e: u -> v 对应一把锁（但锁被管理员收走）

- T_main：`lock(e); spawn_threads();`
- T_u：`work(u); unlock(e);`（做完任务放回锁）
- T_v：`lock(e); work(v);`（需要锁才能开始）

Release-Acquire 天然实现了 happens-before 关系。

其实是一个未定义行为。因为线程库要求 Acquire 和 Release 必须在同一个线程中使用。

类比：停车场、游泳池……

信号量：带一个计数器 count（初始化时指定）的互斥锁。

API：

```cpp
void P(sem_t *sem) {  // Acquire
    mutex_lock(&sem->lk);
    while (!(sem->count > 0)) {
        cond_wait(&sem->cv, &sem->lk);
    }
    sem->count--;  // 消耗一个 token (信号)
    mutex_unlock(&sem->lk);
}

void V(sem_t *sem) {  // Release
    mutex_lock(&sem->lk);
    sem->count++;  // 创建一个 token (信号)
    cond_broadcast(&sem->cv);
    mutex_unlock(&sem->lk);
}
```

## 信号量实现同步

用信号量实现互斥锁：

```cpp
sem_t sem = SEM_INIT(1);
// 只有一个车位的停车场
// 只有 🔑 x 1 的桌子

void lock() {
    P(&sem);  // acquire: get 🔑
}

void unlock() {
    V(&sem);  // release: put 🔑
}
```

典型应用：

1. 实现一次临时的 happens-before: A → B
   - s = 0
   - A → release: V(s) → acquire: P(s) → B。这就是最开始的 "用互斥锁实现同步"
2. 控制并发数 <= n（管理计数型资源）

实现计算图的两种方式：

- 考虑线程 join：为每条边 / 节点计数。

eg：优雅地实现生产者-消费者：

```cpp
sem_t empty = SEM_INIT(depth);
sem_t fill = SEM_INIT(0);

void T_produce() { P(&empty); printf("("); V(&fill); }
void T_consume() { P(&fill); printf(")"); V(&empty); }
```

整个系统满足 empty + filled + 正在打印的线程 = 缓冲区大小的全局约束。

## 信号量 v.s. 条件变量

信号量：
- 干净、优雅，完美地解决了生产者-消费者问题
- 但 "count" 不总是能很好地代表同步条件

条件变量：
- 万能：适用于任何同步条件
- 丑陋：代码总感里有什么脏东西 (spin loop)

```cpp
lock(&lk);
while (!cond) {
    wait(&cv, &lk);
}
unlock(&lk):
```

更复杂的同步问题："或"这个条件是单个信号量无法表达的。

- 信号量必须等待 "一个计数器"
- 条件变量可以是 "任意全局状态的条件"

哲学家吃饭问题：

- 条件变量：同步条件：avail[lhs] && avail[rhs]
- 信号量：`P(&sem[lhs]) && P(&sem[rhs])`
    - 看起来没什么问题？
    - 当互斥锁用就行了

---

成功的尝试：信号量。

如果 5 个哲学家同时举起左手的叉子……
- 我们需要禁止这件事发生

Workaround 1: 从桌子上赶走一个人
- 直观理解：大家先从桌上退出
- 想吃饭，先得拿到桌上的 🔑
- 吃完饭，把 🔑 还回去
- 实现最多只有 4 个人可以上桌，就不会循环等待了

Workaround 2: Lock Ordering
- 给叉子编号，总是先拿编号小的

---

信号量不总是 "优雅"
- Systems 要的是 absolutely correct 的方案
- 数值型资源不总是能很好地代表同步条件

加强版生产者/消费者问题：同步四类线程
- put(x) - P(&empty) → put(x) → V(&fill)
- get() - P(&fill) → get() → V(&empty)
- close() - ???
- open() - ???

信号量的实现复杂，条件变量就容易了：
- broadcast → all_closed → can_reopen = 1
- 无论 "条件" 多复杂，总是一个 "全局状态的计算结果"
- put/get 时可以根据是否有 pending close 做出不同判断
- 但信号量实现起来就很麻烦了

---

信号量实现条件变量：

```cpp
void wait(cond_t *cv, mutex_t *mutex) {
    cv->nwait++;
    mutex_unlock(mutex);
    P(&cv->sleep);
    mutex_lock(mutex);
}

void broadcast(cond_t *cv) {
    mutex_lock(&cv->lock);
    for (int i = 0; i < cv->nwait; i++)
        V(&cv->sleep);
    cv->nwait = 0;
    mutex_unlock(&cv->lock);
}
```

- 唤醒丢失: 一个 "早就 wait 但没有 P" 的线程会抢走唤醒
- Release-wait 必须实现成 "不可分割的原子操作"
- 解决不了，就问操作系统吧 (实际实现靠的是 futex)

理论上可以把任何同步问题变成生产者-消费者问题。

引入一个 "调度线程"

- 就像在哲学家吃饭问题里引入一个发叉子的服务员
- 根据全局状态，决定谁可以继续
- 最好的方式：把条件一起送给 T_waiter，由 T_waiter 决定谁可以继续
```cpp
void T_philosopher(int tid) {
    while (1) {
        send_message_to_waiter();
        P(&can_proceed[tid]);
    }
}
```
- 看起来性能低，但 "调度" 的时间几乎是 O(1) 的
- 只要任务分解得当，对性能的损失就可以忽略不计

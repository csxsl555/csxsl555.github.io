---
title: NJU OS 15 - 并发控制：条件变量和万能同步方法
date: 2026-07-15 22:00:00
tags: [操作系统, OS, 并发, 条件变量, 同步, 生产者消费者]
categories: Notes
---

原视频：<https://www.bilibili.com/video/BV1t3dQBAEzd>

<!-- more -->

## 同步的本质

同步："两个或两个以上随时间变化的量在变化过程中保持一定的相对关系"

用代码表示直觉的同步：

- 同步电路：
```cpp
while (!posedge(clk)) ; // await posedge(clk)
ff_out = ff_in;
```
- 线程 join：
```cpp
spawn(T_1); spawn(T_2); ... spawn(T_n);
while (!all_threads_done()) ; // await all_threads_done()
```

共性：实现"握手"

- 等到某一个条件发生，然后继续分叉执行
- 如果现在条件不发生，一定有一个操作使它发生

**握手的瞬间就有了一个"全局同步"的状态（同步点）**

- 确立"Happens-before"关系

## 发明条件变量

```cpp
mutex_lock(&lk);
while (!check_condition()) {
    cond_wait(&cv, &lk);
}
mutex_unlock(&lk);
```

- `cond_wait()`：释放锁，阻塞当前线程，等待条件变量被唤醒
- `cond_wait()` 等待的线程，通过 `signal(&cv)` 或 `broadcast(&cv)` 唤醒

万能同步的实现方法：

```cpp
// 线程 1
mutex_lock(&lk);
// 修改可能使 sync_cond() 成立的共享状态
cond_broadcast(&cv); // 唤醒所有等待的线程
mutex_unlock(&lk); // Release lock

// 线程 2
mutex_lock(&lk); // Acquire lock
while (!sync_cond()) { //条件不成立时进入等待
    cond_wait(&cv, &lk); // 等待并自动释放 lk，被唤醒时重新获得 lk
}
// ... 执行后续操作
mutex_unlock(&lk); // Release lock
```

## 使用条件变量

生产者-消费者问题！

Producer 和 Consumer 共享一个缓冲区：

- Producer（生产数据）：如果缓冲区有空位，放入；否则等待
- Consumer（消费数据）：如果缓冲区有数据，取出；否则等待
- 同步：同一个 object 的生产必须 happens-before 消费

```cpp
void produce(Object obj);
Object consume();
```

一个等价的表述：括号配对。

正确打开方式：想清楚程序继续执行的条件，剩下的抄代码模板。

- 什么时候可以 produce，什么时候可以 consume？

```cpp
mutex_lock(&lk);
while (!cond) { // cond 可以是任意的计算
    cond_wait(&cv, &lk);
}
assert(cond); // 此时 cond 成立且持有锁 lk
mutex_unlock(&lk);
```

```cpp
mutex_lock(&lk);
cond = true;
cond_broadcast(&cv); // 唤醒所有等待的线程
mutex_unlock(&lk);
```

生产 / 消费的条件是什么？

- 嵌套深度 d < n 可以生产；d > 0 可以消费

```cpp
void T_producer() {
    mutex_lock(&lk);
    while (!(depth < n)) {
        cond_wait(&cv, &lk);
    }

    assert(depth < n);
    depth++;
    printf("("); // put object to queue

    cond_broadcast(&cv); // 唤醒所有等待的线程
    mutex_unlock(&lk);
}
```

万能的同步方法：状态机？

## 实现有向无环计算图

计算任务在节点上。（可以使用 shared memory）

边 (u, v) 表示 v 的计算要用到 u 产生的值。

- (u, v) 代表一个 happens-before 关系：u 的计算必须在 v 的计算之前完成。
- v 开始的时候，必须能看到 u 对共享内存所有的修改

几乎总是可以用这个视角理解并行计算。

- 为每个计算节点设置一个线程和条件变量：

```cpp
void T_u() { // u -> v
    ... // 计算 u
    mutex_lock(v->lock);
    v->n_done++;
    cond_broadcast(v->cv); // 这里是可以 signal 的
    mutex_unlock(v->lock);
}

void T_v() {
    mutex_lock(v->lock);
    while (!(v->n_done == v->n_predecessors)) {
        cond_wait(v->cv, v->lock);
    }
    mutex_unlock(v->lock);
    ... // 计算 v
}
```

- 实现一个任务的调度器。
- 一个生产者，许多消费者循环（也叫做 Executor Pool）

```cpp
mutex_lock(&lk);
while (!(all_done || has_job(tid))) {
    cond_wait(&worker_cv[tid], &lk);
}
mutex_unlock(&lk);

if (all_done) {
    break; // 退出循环
} else {
    process_job(tid);
}

cond_signal(&sched_cv); // 唤醒调度器
```

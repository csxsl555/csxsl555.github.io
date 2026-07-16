---
title: 与Python并发有关的几种方法
date: 2026-07-15 14:00:00
tags: [Python, 并发, 多线程, queue, 锁]
categories: Python
---

起因是在写 clownpiece-torch 时遇到 DAG 并行调度问题。然后发现似乎啥也没学。🤡

<!-- more -->


## queue 标准库

### 基本操作

`import queue` 导入。

创建可以指定最大容量：`q = queue.Queue(maxsize=10)`，如果不指定 `maxsize`，则队列大小无限制。

`q.put(item)` 将 item 放入队列，如果队列已满，则阻塞直到有空间。

`q.get()` 从队列中取出一个 item，如果队列为空，则阻塞直到有 item 可用。

`q.qsize()` 返回队列中 item 的数量。

其实这个库里面还有栈：`q = queue.LifoQueue(maxsize=10)`，和优先队列：`q = queue.PriorityQueue(maxsize=10)`。

优先队列每个元素是 tuple 类型，tuple 的第一个元素是优先级，第二个元素是实际的 item。优先级越小，优先级越高。

### 阻塞与非阻塞

由 `block = True / False` 决定。

- True：可以设置阻塞时间，超出时间之后会抛出满 / 空异常。
- False：如果队列满 / 空，则直接抛出异常（相当于阻塞时间为 0）。

阻塞时间可以通过 `timeout` 参数设置，单位是秒。

例如：

```python
q = queue.Queue(maxsize=3)
q.put(1)
q.put(2)
q.put(3)
# 队列已满，阻塞 1 秒后抛出异常
try:
    q.put(4, block=True, timeout=1)
except queue.Full:
    print("队列已满，无法添加元素")
```

### 任务同步

put 默认调用 task_done()，get 默认调用 join()。可以通过 `q.task_done()` 和 `q.join()` 来实现任务同步。

```python
def worker(q):
    while True:
        item = q.get()
        time.sleep(0.5) # 模拟处理时间
        # 处理 item
        print(f"Processing {item}")
        q.task_done() # 通知任务完成

q = queue.Queue()

# 创建守护线程（threading.Thread）
t = threading.Thread(target=worker, args=(q,), daemon=True)
# 启动守护线程
t.start()

# 提交任务
for i in range(3):
    q.put(f"[任务 - {i}]")
print("等待任务完成...")
q.join() # 阻塞直到所有任务完成
print("所有任务已完成")
```

### 多线程安全

主要来自于互斥锁和条件变量。

- 互斥锁：每次 put / get 都会自动获取锁，执行结束之后释放。
- 条件变量：可以在队列为空时阻塞线程，直到有新的 item 被放入队列。

具体来说，queue.Queue 内部使用了 threading 模块中的 Lock 和 Condition 来实现线程安全。每次调用 put() 或 get() 方法时，都会自动获取锁，确保同一时间只有一个线程可以操作队列，从而避免数据竞争和不一致的问题。

#### 互斥锁（Mutex Lock）的具体使用

互斥锁用来保证同一时刻只能有一个线程访问共享资源（如全局变量、文件、列表等），从而避免“数据竞争”（Data Race）。

常用方法：
- `lock.acquire()`: 尝试获取锁。如果锁已被其他线程占用，当前线程会阻塞，直到锁被释放。
- `lock.release()`: 释放锁。
- **推荐写法**：在 Python 中，强烈建议使用 `with lock:` 上下文管理器，它会在进入时自动 `acquire()`，在执行完毕或发生异常时自动 `release()`，能有效防止死锁。

代码示例：多线程安全计数器

```python
import threading

shared_counter = 0
lock = threading.Lock()

def increment_task():
    global shared_counter
    for _ in range(100000):
        # 使用 with 语句自动获取和释放锁
        with lock:
            # 在这块区域内，同一时刻绝对只有一个线程能执行
            shared_counter += 1

# 启动 5 个线程同时进行累加操作
threads = [threading.Thread(target=increment_task) for _ in range(5)]

for t in threads:
    t.start()
for t in threads:
    t.join()

# 因为加了锁，结果永远是 500000，不会发生数据丢失
print(f"最终计数: {shared_counter}") 
```

#### 条件变量（Condition Variable）的具体使用

条件变量允许一个或多个线程在等待某个条件满足（例如：队列不为空）时被阻塞，直到另一个线程改变了状态并发出通知。条件变量内部总是绑定着一个互斥锁。

常用方法：
- `cond.acquire()` / `cond.release()` 或 `with cond:`：先获取底层的锁。
- `cond.wait()`：**释放底层的锁** 并让当前线程进入阻塞等待状态。直到其他线程调用 `notify()` 或 `notify_all()` 唤醒它，它被唤醒后会 **重新尝试获取锁**，获取到之后再继续往下执行。
- `cond.notify()`：唤醒一个正在 `wait()` 的线程。
- `cond.notify_all()`：唤醒所有正在 `wait()` 的线程。

代码示例：经典的“生产者-消费者”模型（这也是 `queue.Queue` 的底层原理）

```python
import threading
import time

items = []  # 共享资源：模拟一个队列
condition = threading.Condition() # 创建条件变量

def consumer():
    with condition: # 1. 获取锁
        # 注意：这里必须用 while 循环检查条件，防止“虚假唤醒”(spurious wakeup)
        while len(items) == 0:
            print("消费者：队列为空，进入阻塞等待...")
            condition.wait()  # 2. 释放锁并挂起线程，直到被 notify 唤醒
        
        # 3. 被唤醒且重新拿到锁后，继续执行
        item = items.pop(0)
        print(f"消费者：成功消费了 [{item}]")

def producer():
    time.sleep(1) # 模拟生产耗时
    with condition: # 1. 获取锁
        item = "数据包A"
        items.append(item)
        print(f"生产者：成功生产了 [{item}]")
        
        condition.notify() # 2. 通知正在等待的消费者线程
        print("生产者：已发送唤醒通知")

# 启动线程
t_consumer = threading.Thread(target=consumer)
t_producer = threading.Thread(target=producer)

t_consumer.start()
t_producer.start()

t_consumer.join()
t_producer.join()
```

#### 它们是如何在 `queue.Queue` 中协作的？

当我们直接使用 `queue.Queue` 时，Python 已经替我们在内部把上述代码封装好了：
- 当调用 `queue.put(item)` 时：内部获取锁 -> 把 item 放入底层双端队列 -> 调用 `condition.notify()` 告诉 get 线程“有货了” -> 释放锁。
- 当调用 `queue.get()` 时：内部获取锁 -> 检查队列，如果为空则 `condition.wait()` 阻塞等待 -> 一旦被 put 唤醒，取出 item -> 释放锁。

正因如此，**开发者在业务代码中直接使用 `queue.Queue` 时，不需要再手动写 `lock` 和 `condition`，极大地简化了多线程编程的复杂度**。

## 生产者-消费者模型

```python
ready_queue = queue.Queue()
# 消费者（Worker线程）阻塞等待获取任务
node_task = ready_queue.get() 
# 生产者放入新任务
ready_queue.put(new_task)
```

## 并发控制：细粒度锁

在多线程环境下，所有线程都在共享并修改同一个图结构，可能会导致数据竞争和不一致的问题。如果不加锁，会引发数据竞争。如果都加锁（粗粒度锁），就会退化成单线程。为了避免这种情况，我们可以使用细粒度锁（Fine-grained Locking）来控制对共享资源的访问。

细粒度锁：只锁住操作共享变量的几行代码。

例如：

```python
graph_lock = threading.Lock()

# 【无锁区域：极度耗时，并发执行】
# 底层的张量运算（如矩阵乘法）在 C 语言层面会释放 Python 的 GIL
node_task.run() 

# 【加锁区域：极度快速，排队执行】
with graph_lock:
    # 仅保护字典的读写和整数加减
    dependencies[edge.node] -= 1
    if dependencies[edge.node] == 0:
        # ... 生成新任务 ...
```

## 内存管理：引用计数与即时释放

一个节点的所有输入梯度都收集完毕，准备装入 NodeTask 投入执行队列时，使用 pop 操作将其从暂存字典中移除。

```python
# 错误做法（内存泄漏隐患）：
next_inputs = self.inputs_buffer[edge.node]

# 正确做法（即时释放内存）：
next_inputs = self.inputs_buffer.pop(edge.node)
```

底层原理：Python 的内存管理依赖引用计数（Reference Counting）。
- 使用 `pop()` 会解除字典对这批庞大张量的引用（引用计数 -1）。
- 当 NodeTask 执行完毕后，这批张量的最后一次引用也被消除，引用计数归零。
- Python 的 **垃圾回收器（Garbage Collector, GC）** 会立即介入，将内存归还给操作系统/显存池。

## 线程安全退出：Sentinel Cascade

如果不做特殊处理，Worker 线程会永远卡在 `ready_queue.get()` 处休眠。主线程在等待 `t.join()` 时，程序会死锁，永远无法正常退出。不能用 `while not queue.empty()`，因为队列为空不代表所有计算完毕（可能其他线程正在算最后一个大矩阵）。

解决方案：使用哨兵（Sentinel）来通知 Worker 线程退出。

```python
SENTINEL = object()  # 独一无二的标记

def worker():
    while True:
        node_task = ready_queue.get()
        
        # 1. 发现标记，准备退出
        if node_task is SENTINEL:
            # 2. 传递标记
            ready_queue.put(SENTINEL)
            break
            
        # ... 执行常规任务 ...
        
        with graph_lock:
            # 当最后一个任务彻底完成时，由那个完成它的线程放入第一个标记
            if completed_nodes >= total_nodes:
                ready_queue.put(SENTINEL)
```

设计精髓（多米诺骨牌效应）：
- 当 `completed_nodes` 达标时，丢入一颗 `SENTINEL`。
- 某一个休眠的线程 A 被唤醒，拿到 `SENTINEL`，它知道要下班了。
- 核心操作：A 在退出前，把 `SENTINEL` 再次放回队列，唤醒线程 B。
- 线程 B 拿到，再放回唤醒 C，以此类推。所有线程优雅地、安全地依次退出。

## 源码

```python
def _run_multi_thread(self):
    ready_queue = queue.Queue()
    graph_lock = threading.Lock()
    total_nodes = len(self.nodes)
    completed_nodes = 0
    errors = []  # collect worker errors to avoid silent failures
    SENTINEL = object()  # unique marker to signal worker shutdown

    for root in self.roots:
        ready_queue.put(NodeTask(root, [root.run()], self))

    num_threads = min(4, max(1, total_nodes))

    def worker():
        nonlocal completed_nodes
        while True:
            node_task = ready_queue.get()  # block until work is available
            if node_task is SENTINEL:
                ready_queue.put(SENTINEL) # pass sentinel to next worker
                break # exit

            try:
                node_task.run()
            except Exception as e:
                errors.append(e)

            with graph_lock:
                for edge in node_task.node.next_edges:
                    if edge.node is not None:
                        self.dependencies[edge.node] -= 1
                        if self.dependencies[edge.node] == 0:
                            next_inputs = self.inputs_buffer.pop(edge.node)
                            new_task = NodeTask(edge.node, next_inputs, self)
                            ready_queue.put(new_task)
                completed_nodes += 1
                # all nodes processed → start sentinel cascade
                if completed_nodes >= total_nodes:
                    ready_queue.put(SENTINEL)

    threads = []
    for _ in range(num_threads):
        t = threading.Thread(target=worker, daemon=True)
        t.start()
        threads.append(t)

    for t in threads:
        t.join()

    if errors:
        raise RuntimeError(f"backward error: {errors[0]}")
```

## 参考

<https://www.bilibili.com/video/BV1tHRQBaEdS>
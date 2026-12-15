---
title: OpenMP 入门
date: 2026-07-15 16:00:00
tags: [OpenMP, 并行计算, HPC, C++]
categories: Notes
---

## 什么是 OpenMP

OpenMP（Open Multi-Processing），是一种用于在 **共享内存** 的多处理器系统上进行并行编程的 API。它通过在代码中添加 pragmas 的方式简单地将串行代码并行化，不需要深入底层硬件或复杂的多线程管理。支持 C、C++ 和 Fortran 等编程语言。

<!-- more -->

## OpenMP 编程模型

### 共享内存模型

指的是所有线程在同一个地址空间中共享数据。这意味着不同线程可以访问相同的内存位置且可以共享变量的值。

共享变量：在 OpenMP 中，默认情况下，大多数变量是共享的，即所有线程都可以访问和修改这些变量的值。

私有变量：每个线程都有自己的私有副本，互不干扰。可以通过 `private` 关键字显式声明私有变量。

数据竞争（Race Condition）：由于多个线程同时访问和修改共享变量，可能会导致数据不一致的问题。为避免数据竞争，可以使用同步机制，如 `critical` 和 `atomic` 等。

### 并行区域

由编译器指令 `#pragma omp parallel` 指定的一段代码，告诉 OpenMP 在这段代码中创建多个线程并行执行。

### Fork-Join 模型

从单线程开始执行，进入并行区域开始并行执行，在并行区域结尾进行同步和结束线程。

{% asset_img image.png %}

## 基本指令

OpenMP 的功能主要是通过编译指令（Directives）和相关的子句（Clauses）来实现的。

- `parallel`
  - 用于定义一个并行区域，启动多个线程并行执行该区域中的代码。
  - 示例：
    ```cpp
    #pragma omp parallel
    {
        // 并行执行的部分
        printf("Hello from thread %d\n", omp_get_thread_num());
    }
    ```
- `for`
  - 用于将循环迭代分配给不同的线程执行，实现循环并行化。
  - 示例：
    ```cpp
    #pragma omp parallel for
    for (int i = 0; i < N; i++) {
        // 并行执行的循环体
        array[i] = compute(i);
    }
    ```
- `single`
  - 用于指定某段代码只由一个线程执行，其他线程将跳过该代码块。
- `sections`
  - 用于指定不同的代码块由不同的线程执行，适用于任务并行化。
  - 示例：
    ```cpp
    #pragma omp parallel sections
    {
        #pragma omp section
        { /* task A */ }
        #pragma omp section
        { /* task B */ }
    }
    ```

## 数据作用域

- `shared(list)`
  - 默认情况下，并行区域外申明的变量在并行区域中是共享的，可以使用 `shared` 子句显式指定变量为共享的。
  - 示例：
    ```cpp
    int a = 10;
    #pragma omp parallel shared(a)
    {
        // 所有线程共享变量 a
        printf("Thread %d sees a = %d\n", omp_get_thread_num(), a);
    }
    ```
- `private(list)`
  - 指定变量为私有的，每个线程都有自己的副本，互不干扰。并行区域内申明的变量默认为私有的，并行区域外申明的变量需要显式申明 private。
  - 示例：
    ```cpp
    int b = 20;
    #pragma omp parallel private(b)
    {
        // 每个线程都有自己的 b 副本
        b += omp_get_thread_num();
        printf("Thread %d has b = %d\n", omp_get_thread_num(), b);
    }
    ```
  - `firstprivate(list)`
    - 用于指定变量为私有的，并且在进入并行区域时，每个线程的私有副本会被初始化为并行区域外该变量的值。
    - 示例：
      ```cpp
      int c = 30;
      #pragma omp parallel firstprivate(c)
      {
          // 每个线程都有自己的 c 副本，初始值为 30
          c += omp_get_thread_num();
          printf("Thread %d has c = %d\n", omp_get_thread_num(), c);
      }
      ```
  - `lastprivate(list)`
    - 用于指定变量为私有的，并且在并行区域结束后，最后一个线程的私有副本的值会被赋值给并行区域外的该变量。
    - 示例：
      ```cpp
      int d = 40;
      #pragma omp parallel lastprivate(d)
      {
          // 每个线程都有自己的 d 副本
          d += omp_get_thread_num();
          printf("Thread %d has d = %d\n", omp_get_thread_num(), d);
      }
      // 并行区域结束后，d 的值为最后一个线程的副本值
      printf("After parallel region, d = %d\n", d);
      ```
- `reduction(operator:list)`
  - 用于指定变量在并行区域中进行归约操作（如求和、求积、求最大值），所有线程的私有副本会在并行区域 **结束后** 进行归约操作，结果赋值给并行区域外的该变量。
  - 示例：
    ```cpp
    int sum = 0;
    #pragma omp parallel for reduction(+:sum)
    for (int i = 0; i < N; i++) {
        sum += array[i];
    }
    // 并行区域结束后，sum 的值为所有线程的私有副本的和
    printf("Total sum = %d\n", sum);
    ```

## 调度方法

当使用 `omp for` 时，OpenMP 需要决定如何将循环的迭代次数分配给线程。这通过 `schedule` 子句控制，可以指定不同的调度策略：

- `schedule(static, [chunk_size])`
  - 静态调度：将循环迭代均匀分配给线程，每个线程分配固定数量的迭代次数。
  - 示例：
    ```cpp
    #pragma omp parallel for schedule(static, 2)
    for (int i = 0; i < N; i++) {
        // 每个线程处理 2 个迭代
    }
    ```
- `schedule(dynamic, [chunk_size])`
  - 动态调度：线程在完成当前分配的迭代后，会从剩余的迭代中获取新的任务，适用于迭代时间不均匀的情况。
  - 示例：
    ```cpp
    #pragma omp parallel for schedule(dynamic, 2)
    for (int i = 0; i < N; i++) {
        // 每个线程处理 2 个迭代，完成后获取新的任务
    }
    ```
- `schedule(guided, [chunk_size])`
  - 引导调度：类似于动态调度，但每次分配的迭代数量会逐渐减少，适用于迭代时间不均匀且前期迭代较多的情况。是 `static` 和 `dynamic` 的折中方案。
  - 示例：
    ```cpp
    #pragma omp parallel for schedule(guided, 2)
    for (int i = 0; i < N; i++) {
        // 每个线程处理逐渐减少的迭代
    }
    ```
- `auto`
  - 自动调度将调度策略的选择权交给编译器或运行时库，由它们决定最佳的调度方式。
- `schedule(runtime)`
  - 运行时调度允许在程序运行时通过环境变量 `OMP_SCHEDULE` 来指定调度策略和块大小。

{% asset_img image-1.png %}

## 同步机制

同步是用来协调线程间的执行顺序和保证对共享数据访问的正确性。

- `critical`
  - 用于指定一段代码块为临界区，确保同一时间只有一个线程可以执行该代码块，从而避免数据竞争。开销较大。
  - 示例：
    ```cpp
    #pragma omp critical
    {
        // 临界区代码，确保线程安全
        shared_variable++;
    }
    ```
- `atomic`
  - 用于对共享变量的简单操作（如加减）进行原子操作，确保操作的原子性，避免数据竞争。比 `critical` 更轻量，是保护简单更新的首选。
  - 示例：
    ```cpp
    #pragma omp atomic
    shared_variable++;
    ```
- `barrier`
  - 一个同步点。所有线程必须执行到 `barrier` 处才会继续向下执行，没有任何线程可以提前。在并行区域末尾会有一个隐式的 `barrier`。
- `master`
  - 指定一块代码只由主线程运行。
- `single`
  - 指定一块代码只由线程组中第一个到达的线程执行。

## 环境变量

OpenMP 允许通过环境变量在运行时控制并行行为，而无需重新编译代码。

- `OMP_SCHEDULE`
  - 用于设置循环调度策略和块大小。例如：
    ```bash
    export OMP_SCHEDULE="dynamic,4"
    ```
- `OMP_NUM_THREADS`
  - 用于设置并行区域中线程的数量。例如：
    ```bash
    export OMP_NUM_THREADS=4
    ```
- `OMP_PROC_BIND`
  - 启用或禁用线程绑定到处理器。有效值为 TRUE 或 FALSE。
  - 控制线程与处理器核心的亲和性（绑定关系），对性能优化非常重要。
- `OMP_STACKSIZE`
  - 控制创建（非主）线程的堆栈大小。

## 如何编译运行

`g++ -fopenmp my_program.cpp -o my_program`

## 参考

<https://xflops.sjtu.edu.cn/hpc-start-guide/parallel-computing/openmp>

<https://diefish1024.github.io/posts/hpc/openmp-%E5%85%A5%E9%97%A8/>

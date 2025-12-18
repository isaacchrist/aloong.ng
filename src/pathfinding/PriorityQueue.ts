/**
 * Priority Queue Implementation
 * Min-heap based priority queue for A* pathfinding
 */

export interface PriorityQueueNode<T> {
    item: T;
    priority: number;
}

export class PriorityQueue<T> {
    private heap: PriorityQueueNode<T>[] = [];
    private itemMap: Map<T, number> = new Map(); // For O(1) contains check

    /**
     * Returns the number of items in the queue
     */
    get size(): number {
        return this.heap.length;
    }

    /**
     * Checks if the queue is empty
     */
    isEmpty(): boolean {
        return this.heap.length === 0;
    }

    /**
     * Checks if an item exists in the queue
     */
    contains(item: T): boolean {
        return this.itemMap.has(item);
    }

    /**
     * Adds an item with given priority
     */
    enqueue(item: T, priority: number): void {
        const node: PriorityQueueNode<T> = { item, priority };
        this.heap.push(node);
        this.itemMap.set(item, this.heap.length - 1);
        this.bubbleUp(this.heap.length - 1);
    }

    /**
     * Removes and returns the item with lowest priority
     */
    dequeue(): T | undefined {
        if (this.isEmpty()) {
            return undefined;
        }

        const min = this.heap[0];
        const last = this.heap.pop()!;
        this.itemMap.delete(min.item);

        if (this.heap.length > 0) {
            this.heap[0] = last;
            this.itemMap.set(last.item, 0);
            this.bubbleDown(0);
        }

        return min.item;
    }

    /**
     * Returns the item with lowest priority without removing it
     */
    peek(): T | undefined {
        return this.heap[0]?.item;
    }

    /**
     * Updates the priority of an existing item
     */
    updatePriority(item: T, newPriority: number): void {
        const index = this.findIndex(item);
        if (index === -1) {
            this.enqueue(item, newPriority);
            return;
        }

        const oldPriority = this.heap[index].priority;
        this.heap[index].priority = newPriority;

        if (newPriority < oldPriority) {
            this.bubbleUp(index);
        } else {
            this.bubbleDown(index);
        }
    }

    private findIndex(item: T): number {
        for (let i = 0; i < this.heap.length; i++) {
            if (this.heap[i].item === item) {
                return i;
            }
        }
        return -1;
    }

    private bubbleUp(index: number): void {
        while (index > 0) {
            const parentIndex = Math.floor((index - 1) / 2);
            if (this.heap[parentIndex].priority <= this.heap[index].priority) {
                break;
            }
            this.swap(parentIndex, index);
            index = parentIndex;
        }
    }

    private bubbleDown(index: number): void {
        while (true) {
            const leftChild = 2 * index + 1;
            const rightChild = 2 * index + 2;
            let smallest = index;

            if (leftChild < this.heap.length &&
                this.heap[leftChild].priority < this.heap[smallest].priority) {
                smallest = leftChild;
            }

            if (rightChild < this.heap.length &&
                this.heap[rightChild].priority < this.heap[smallest].priority) {
                smallest = rightChild;
            }

            if (smallest === index) {
                break;
            }

            this.swap(index, smallest);
            index = smallest;
        }
    }

    private swap(i: number, j: number): void {
        [this.heap[i], this.heap[j]] = [this.heap[j], this.heap[i]];
        this.itemMap.set(this.heap[i].item, i);
        this.itemMap.set(this.heap[j].item, j);
    }
}

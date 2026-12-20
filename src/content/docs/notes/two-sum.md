---
title: Two Sum
date: 2026-12-14
topic: Code puzzles/neetcode-250
status: settled
---

## The problem

Given an array of integers `nums` and an integer `target`, return the indices `i` and `j` such that `nums[i] + nums[j] == target` and `i != j`.

You may assume that every input has exactly one pair of indices `i` and `j` that satisfy the condition.

Return the answer with the smaller index first.

| Input | Output |
| --- | --- |
| `nums = [3,4,5,6]`, `target = 7` | `[0,1]` |
| `nums = [4,5,6]`, `target = 10` | `[0,2]` |
| `nums = [5,5]`, `target = 10` | `[0,1]` |
: The three examples. In the first, `nums[0] + nums[1] == 7`, so we return `[0, 1]`.

## My Solution

```python solution.py
class Solution:
    def twoSum(self, nums: List[int], target: int) -> List[int]:
        # target = 7

        nums_h = {}
        # nums = [3,4,5,6]
        for i, n in enumerate(nums):
            # nums_h = {3:0, 4:1, 5:2, 6:3}
            nums_h[n] = i

        for i, n in enumerate(nums):

            # 7-3 = 4
            diff = target - n

            # if 4 in hashmap
            # and if index of current not the same as index of hashmap
            if diff in nums_h and i != nums_h[diff]:
                # return current index and the index of the diff
                return [i, nums_h[diff]]
        return []
```

## My second solution

```python solution.py
class Solution:
    def twoSum(self, nums: List[int], target: int) -> List[int]:

        for x in range(len(nums)):
            for y in range(x + 1, len(nums)):
                if nums[x] + nums[y] == target:
                    return [x,y]
        return []
```

## The optimized solution (with better naming)

```python solution.py
class Solution:
    def twoSum(self, nums: List[int], target: int) -> List[int]:
        indices = {}  # val -> index

        for i, n in enumerate(nums):
            indices[n] = i

        for i, n in enumerate(nums):
            diff = target - n
            if diff in indices and indices[diff] != i:
                return [i, indices[diff]]
        return []
```

## Time & space complexity for the optimized solution

- Time complexity: $O(n)$
- Space complexity: $O(n)$

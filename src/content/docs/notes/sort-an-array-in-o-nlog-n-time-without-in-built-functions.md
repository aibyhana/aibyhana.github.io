---
title: Sort an Array in O(nlog(n)) time (without in-built functions)
date: 2026-12-16
topic: Code puzzles/neetcode-250
status: settled
---

Solved! 
Had some difficulty with a part of it. Going to resolve it tomorrow.

Update: not the most efficient solution but this is a medium problem so I am proud of coming up with this solution :) 

```python
class Solution:
    def sortArray(self, nums: List[int]) -> List[int]:
        dic = {}
        result = [] 

        for num in nums:
            if num not in dic: 
                dic[num] = 1 
                continue
            dic[num] += 1

        for num in range(min(nums), max(nums)+1): 
            count = 0
            if num in dic:
                while count < dic.get(num):
                    result.append(num)
                    count += 1 
        return result  
```

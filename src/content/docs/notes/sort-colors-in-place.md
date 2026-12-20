---
title: Sort Colors (in-place)
date: 2026-12-16
topic: Code puzzles/neetcode-250
status: settled
---

# My Solution 
```python
class Solution:

    def sortColors(self, nums: List[int]) -> None:
        """
        Do not return anything, modify nums in-place instead.
        """
        dic = {}           
        # 0, 1, 2 
        for target in range(3):
            for i, num in enumerate(nums): 
                if num == target:  # ordered nums
                    if num not in dic: # count 
                        dic[num] = 1
                        continue
                    dic[num] += 1        
        i = 0            
        for num in dic:
            count = 0
            while count < dic[num]:
                nums[i] = num
                i += 1
                count += 1 
```

# Minor Bragging
I do not want to brag but my solution is amazing! 

Runtime
27ms | Beats 100.00%

Memory
7.7 MB | Beats 99.96%

Time complexity: 
O(n)

Space complexity: 
O(1)

n is the number of elements in the input array nums

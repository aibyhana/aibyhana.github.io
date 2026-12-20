---
title: Top K Frequent Elements
date: 2026-12-17
topic: Code puzzles/neetcode-250
status: settled
---

```python solution.py
class Solution:
    def topKFrequent(self, nums: List[int], k: int) -> List[int]:
        dic = {}
        result = []
        
        # count nums and put them in dictionary 
        for num in nums:
            if num not in dic:
                dic[num] = 1
                continue
            dic[num] += 1

        # loop over dic and append k highest values to result 
        
        for _ in range(k):
            # get biggest value from dictionary
            biggest_value = max(dic, key=dic.get)
            result.append(biggest_value)
            dic.pop(biggest_value)

        return result
```

My idea was to count each element in nums and put the counts along with the elements in a dictionary and then after it, we get the biggest value from dictionary k times then append it to result (list) then return list.

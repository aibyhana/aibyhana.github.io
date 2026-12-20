---
title: Best Time to Buy and Sell Stock
date: 2026-12-20
topic: Code puzzles/neetcode-250
status: settled
---

# My Solution 

```python
class Solution:
    def maxProfit(self, prices: List[int]) -> int:
    
        profit = 0 
        for i in range(len(prices)):
            for j in range(i+1, len(prices)):
                tmp_profit = prices[j] - prices[i]
                if tmp_profit > profit:
                    profit = tmp_profit

        return profit


```

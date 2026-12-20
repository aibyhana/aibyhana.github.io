---
title: Group Anagrams
date: 2026-12-15
topic: Code puzzles/neetcode-250
status: settled
---

# My  Solution
```python solution.py
class Solution:
    def groupAnagrams(self, strs: List[str]) -> List[List[str]]:
        groups = {}
        for word in strs: 
            sorted_word = "".join(sorted(word))
            if sorted_word not in groups: 
                # starting a new group 
                groups[sorted_word] = []
            groups[sorted_word].append(word)
        return list(groups.values())```

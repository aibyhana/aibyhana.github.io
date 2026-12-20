---
title: Design HashMap
date: 2026-12-16
topic: Code puzzles/neetcode-250
status: settled
---

```python
class MyHashMap:

    def __init__(self):
     # because we have constraint 0 <= key, value <= 1,000,000 in the problem
        self.map = [-1] * 1000001 

    def put(self, key: int, value: int) -> None:
        self.map[key] = value

    def get(self, key: int) -> int:
        return self.map[key]
        
    def remove(self, key: int) -> None:
        self.map[key] = -1
        


# Your MyHashMap object will be instantiated and called as such:
# obj = MyHashMap()
# obj.put(key,value)
# param_2 = obj.get(key)
# obj.remove(key)```

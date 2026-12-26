---
title: Chocolate and Flowers
date: 2026-12-26
topic: Code puzzles/neetcode-250
status: settled
---

This is my own NeetCode-style problem. I made it up, so you won't find it on NeetCode.

**Easy** · Strings, Hash Map

# Problem

You want to send a message in a secret code. Each letter has a position in the alphabet, from `A = 1` to `Z = 26`, and its code is `26 - position`. So `A` becomes `25` and `Z` becomes `0`.

- 🍫 goes between the letters of a word
- 🌼 goes between the words

Write a function `encode(message)` that returns the coded message as a string. Upper and lower case count as the same letter.

**Example 1**

```
Input:  message = "Hi you"
Output: "18🍫17🌼1🍫11🍫5"
```

**Example 2**

```
Input:  message = "A zoo"
Output: "25🌼0🍫11🍫11"
```

**Constraints**

- `1 <= len(message) <= 10,000`
- `message` has only English letters, with one space between words

**Follow-up:** can you do it in $O(n)$ time?

# Starter code

```python
class Solution:
    def encode(self, message: str) -> str:
        pass


s = Solution()
assert s.encode("Hi you") == "18🍫17🌼1🍫11🍫5"
assert s.encode("A zoo") == "25🌼0🍫11🍫11"
assert s.encode("z") == "0"
print("All tests passed!")
```

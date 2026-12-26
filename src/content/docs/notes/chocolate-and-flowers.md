---
title: Chocolate and Flowers
date: 2026-12-26
topic: Code puzzles/My Problems
status: settled
---

This is my own NeetCode-style problem. I made it up, so you won't find it on NeetCode. It's based on the encode and decode algorithm from [[Encode and Decode Strings]].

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
def encode(message: str) -> str:
    pass


assert encode("Hi you") == "18🍫17🌼1🍫11🍫5"
assert encode("A zoo") == "25🌼0🍫11🍫11"
assert encode("z") == "0"
print("All tests passed!")
```

# My Solution

```python
from typing import List


def encode (to_code: str) -> str: 
    to_code = to_code.upper()

    alphabet = {
        "A": 1, "B": 2, "C": 3, "D": 4, "E": 5, "F": 6, "G": 7,
        "H": 8, "I": 9, "J": 10, "K": 11, "L": 12, "M": 13, "N": 14,
        "O": 15, "P": 16, "Q": 17, "R": 18, "S": 19, "T": 20, "U": 21,
        "V": 22, "W": 23, "X": 24, "Y": 25, "Z": 26,
    }

    result = []
    coded = ""

    for c in alphabet: 
        alphabet[c] = 26 - alphabet[c]

    for c in to_code:
        if c in alphabet:
            result.append(alphabet[c])
        elif c == " ":
            result.append("🌼")

    for num in range(len(result)): 
        coded += str(result[num]) 
        if num < len(result)-1: 
            if result[num]!="🌼" and result[num+1] != "🌼":
                coded += "🍫"

    return coded



to_code = "Hey you." 

print(encode(to_code))
```

---
title: Python
date: 2026-12-15
topic: Programming Docs
status: growing
---

## Learning Python Resources
https://codingbat.com/python
https://programming-26.mooc.fi/part-1


# Loops

```python loops.py
nums = [3, 2, 4]

# looping over index only
for i in range(len(nums)):
    print(i) # 0,1,2

# looping over index, value
for i, v in enumerate(nums):
    print(i, v) # (0, 3), (1, 2), (2, 4)
    # index, value

# looping over values
for num in nums:
    print(num) # 3, 2, 4

# do something k times
for _ in range(k):

# compare every element
for i in range(len(nums)):
    for j in range(i + 1, len(nums)):   # j always starts after i
        print(nums[i], nums[j])

```

### `range(start, stop, step)`

- takes numbers only. `range(nums)` fails because `nums` is a list
- to get a value, you index the list yourself: `nums[i]`

### `enumerate(iterable, start=0)`

- takes a list, a string or anything you can loop over
- gives `(index, value)` pairs, so you don't need `nums[i]`.
If you need to change a value, use this one. 

All three are $O(n)$ time.

# Sorting a string 

```Reversing.py
text = "python"
reverse_sorted = ''.join(sorted(text, reverse=True))
print(reverse_sorted)
# ytponh

text = "python"
sorted_text = ''.join(sorted(text))
print(sorted_text)
# hnopty
```

source: https://replit.com/discover/how-to-sort-a-string-in-python

# Dictionary 

```python
# to return key based on biggest value from dictionary
most_freq = max(dic, key=dic.get)
```

# Groups 

```python
    if key not in groups:                  
    # if we haven't seen this label yet
        groups[key] = []                   
        # make an empty list for it

    groups[key].append(word)               
    # add the word to that list
```

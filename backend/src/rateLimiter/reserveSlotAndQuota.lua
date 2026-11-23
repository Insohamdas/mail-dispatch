-- KEYS[1] = rl:{senderId}:{YYYY-MM-DD-HH}
-- KEYS[2] = next_send:{senderId}
-- ARGV[1] = nowMs (number)
-- ARGV[2] = hourlyLimit (number)
-- ARGV[3] = minDelayMs (number)
-- ARGV[4] = nextHourStartMs (number)
-- ARGV[5] = quotaTtlSec (number)

local nowMs           = tonumber(ARGV[1])
local hourlyLimit     = tonumber(ARGV[2])
local minDelayMs      = tonumber(ARGV[3])
local nextHourStartMs = tonumber(ARGV[4])
local quotaTtlSec     = tonumber(ARGV[5])

local currentCount = tonumber(redis.call('GET', KEYS[1]) or '0')
if currentCount >= hourlyLimit then
  return { 'HOUR_FULL', nextHourStartMs, currentCount }
end

local nextSendMs = tonumber(redis.call('GET', KEYS[2]) or '0')
local slotTs = math.max(nowMs, nextSendMs)

if slotTs >= nextHourStartMs then
  return { 'HOUR_FULL', nextHourStartMs, currentCount }
end

if slotTs > nowMs + 250 then
  return { 'WAIT', slotTs, currentCount }
end

local newCount = redis.call('INCR', KEYS[1])
if newCount == 1 then
  redis.call('EXPIRE', KEYS[1], quotaTtlSec)
end

local newNextSend = slotTs + minDelayMs
redis.call('SET', KEYS[2], newNextSend, 'EX', 3600)

return { 'OK', newNextSend, newCount }

FROM distributedurlshortenerwithcollision-resistantidgeneration-api:latest

WORKDIR /app

# The API and Worker share dependencies, which are already in the base image.
# We just need to copy the worker's specific code.
COPY . .

CMD ["npm", "start"]

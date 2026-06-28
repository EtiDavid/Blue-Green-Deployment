FROM node:26-alpine3.22
WORKDIR /APP
COPY package*.json .
RUN npm install
EXPOSE 3000
COPY . .
CMD ["npm", "start"]